//! User support conversations and immutable report target snapshots.

use std::{future::Future, time::Duration};

use af_domain::{
    MerchantPoolError, PublicMerchantService, UserId, validate_merchant_description,
    validate_merchant_text,
};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, Condition, DatabaseTransaction, DbErr, EntityTrait, QueryFilter,
    QueryOrder, QuerySelect, Set, TransactionTrait, sea_query::Expr,
};
use serde::{Deserialize, Serialize};
use thiserror::Error;
use tokio::time::timeout;
use tracing::{instrument::WithSubscriber as _, subscriber::NoSubscriber};

use crate::{
    AdminModelLifecycleRecord, AdminModelVisibilityRecord, DatabasePool, DatabaseTimestamp,
    MerchantPoolRepository,
    entity::{model_prices, models},
};

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TicketKind {
    Support,
    Report,
}

impl TicketKind {
    fn code(self) -> i16 {
        match self {
            Self::Support => 0,
            Self::Report => 1,
        }
    }

    fn from_code(code: i16) -> Result<Self, TicketError> {
        match code {
            0 => Ok(Self::Support),
            1 => Ok(Self::Report),
            _ => Err(TicketError::Internal),
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TicketStatus {
    Open,
    Closed,
}

impl TicketStatus {
    fn code(self) -> i16 {
        match self {
            Self::Open => 0,
            Self::Closed => 1,
        }
    }

    fn from_code(code: i16) -> Result<Self, TicketError> {
        match code {
            0 => Ok(Self::Open),
            1 => Ok(Self::Closed),
            _ => Err(TicketError::Internal),
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
pub enum TicketTarget {
    MerchantService {
        pool_id: i64,
        service_id: i64,
        model: Option<String>,
    },
    PlatformModel {
        model: String,
    },
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct TicketTargetSnapshot {
    pub target: TicketTarget,
    pub label: String,
}

pub struct TicketCreate {
    pub kind: TicketKind,
    pub title: String,
    pub body: String,
    pub target: Option<TicketTarget>,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct TicketSummary {
    pub id: i64,
    pub owner_id: i64,
    pub kind: TicketKind,
    pub title: String,
    pub status: TicketStatus,
    pub target: Option<TicketTargetSnapshot>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Clone, Eq, PartialEq, Serialize)]
pub struct TicketMessage {
    pub id: i64,
    pub author_id: i64,
    pub staff: bool,
    pub body: String,
    pub created_at: i64,
}

#[derive(Clone, Eq, PartialEq, Serialize)]
pub struct TicketDetail {
    pub ticket: TicketSummary,
    pub messages: Vec<TicketMessage>,
    pub next_after_id: Option<i64>,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct TicketPage {
    pub items: Vec<TicketSummary>,
    pub next_before_id: Option<i64>,
}

#[derive(Clone, Copy, Debug, Error, Eq, PartialEq)]
pub enum TicketError {
    #[error("Invalid support ticket")]
    InvalidInput,
    #[error("Support ticket target unavailable")]
    InvalidTarget,
    #[error("Support ticket not found")]
    NotFound,
    #[error("Support ticket status conflict")]
    Conflict,
    #[error("Support ticket storage unavailable")]
    Internal,
}

#[derive(Clone)]
pub struct SupportTicketRepository {
    pool: DatabasePool,
    merchants: MerchantPoolRepository,
    timeout: Duration,
}

impl SupportTicketRepository {
    #[must_use]
    pub fn new(pool: DatabasePool, timeout: Duration) -> Self {
        Self {
            merchants: MerchantPoolRepository::new(pool.clone(), timeout),
            pool,
            timeout,
        }
    }

    pub async fn create(
        &self,
        owner: UserId,
        write: TicketCreate,
    ) -> Result<TicketDetail, TicketError> {
        let title = write.title.trim();
        let body = write.body.trim();
        if !validate_merchant_text(title, 160, false)
            || !validate_merchant_description(body, 8000, false)
            || (write.kind == TicketKind::Report && write.target.is_none())
        {
            return Err(TicketError::InvalidInput);
        }

        self.bounded(async {
            let target = match write.target {
                Some(target) => {
                    let snapshot = self.target_snapshot(owner, target).await?;
                    Some(serde_json::to_string(&snapshot).map_err(|_| TicketError::Internal)?)
                }
                None => None,
            };
            let transaction = self.pool.connection().begin().await.map_err(db_error)?;
            let now = DatabaseTimestamp::now_utc().unix_timestamp();
            let row = tickets::ActiveModel {
                owner_id: Set(owner.get()),
                kind: Set(write.kind.code()),
                title: Set(title.to_owned()),
                status: Set(TicketStatus::Open.code()),
                target: Set(target),
                reply_count: Set(0),
                created_at: Set(now),
                updated_at: Set(now),
                ..Default::default()
            }
            .insert(&transaction)
            .await
            .map_err(db_error)?;
            let message = insert_message(&transaction, row.id, owner, false, body, now).await?;
            let ticket = decode_ticket(row)?;
            transaction.commit().await.map_err(db_error)?;
            Ok(TicketDetail {
                ticket,
                messages: vec![message],
                next_after_id: None,
            })
        })
        .await
    }

    pub async fn list(
        &self,
        owner: Option<UserId>,
        status: Option<TicketStatus>,
        before_id: Option<i64>,
        limit: u64,
    ) -> Result<TicketPage, TicketError> {
        let limit = checked_page(before_id, limit)?;
        self.bounded(async {
            let mut query = ticket_query(owner);
            if let Some(status) = status {
                query = query.filter(tickets::Column::Status.eq(status.code()));
            }
            if let Some(before_id) = before_id {
                query = query.filter(tickets::Column::Id.lt(before_id));
            }
            let mut rows = query
                .order_by_desc(tickets::Column::Id)
                .limit(limit + 1)
                .all(self.pool.connection())
                .await
                .map_err(db_error)?;
            let next_before_id = page_cursor(&mut rows, limit, |row| row.id);
            let items = rows
                .into_iter()
                .map(decode_ticket)
                .collect::<Result<_, _>>()?;
            Ok(TicketPage {
                items,
                next_before_id,
            })
        })
        .await
    }

    pub async fn detail(
        &self,
        owner: Option<UserId>,
        id: i64,
        after_id: Option<i64>,
        limit: u64,
    ) -> Result<TicketDetail, TicketError> {
        let limit = checked_page(after_id, limit)?;
        self.bounded(async {
            let row = ticket_query(owner)
                .filter(tickets::Column::Id.eq(id))
                .one(self.pool.connection())
                .await
                .map_err(db_error)?
                .ok_or(TicketError::NotFound)?;
            let mut query = messages::Entity::find().filter(messages::Column::TicketId.eq(row.id));
            if let Some(after_id) = after_id {
                query = query.filter(messages::Column::Id.gt(after_id));
            }
            let mut rows = query
                .order_by_asc(messages::Column::Id)
                .limit(limit + 1)
                .all(self.pool.connection())
                .await
                .map_err(db_error)?;
            let next_after_id = page_cursor(&mut rows, limit, |row| row.id);
            Ok(TicketDetail {
                ticket: decode_ticket(row)?,
                messages: rows.into_iter().map(TicketMessage::from).collect(),
                next_after_id,
            })
        })
        .await
    }

    pub async fn reply(
        &self,
        actor: UserId,
        staff: bool,
        id: i64,
        body: String,
    ) -> Result<TicketMessage, TicketError> {
        let body = body.trim();
        if !validate_merchant_description(body, 8000, false) {
            return Err(TicketError::InvalidInput);
        }
        self.bounded(async {
            let owner = (!staff).then_some(actor);
            let transaction = self.pool.connection().begin().await.map_err(db_error)?;
            let now = DatabaseTimestamp::now_utc().unix_timestamp();
            // A conditional UPDATE serializes replies against status changes on all supported databases.
            let result = tickets::Entity::update_many()
                .col_expr(
                    tickets::Column::ReplyCount,
                    Expr::col(tickets::Column::ReplyCount).add(1),
                )
                .col_expr(tickets::Column::UpdatedAt, Expr::value(now))
                .filter(tickets::Column::Id.eq(id))
                .filter(tickets::Column::Status.eq(TicketStatus::Open.code()))
                .filter(owner_condition(owner))
                .exec(&transaction)
                .await
                .map_err(db_error)?;
            if result.rows_affected == 0 {
                let exists = ticket_query(owner)
                    .filter(tickets::Column::Id.eq(id))
                    .one(&transaction)
                    .await
                    .map_err(db_error)?
                    .is_some();
                return Err(if exists {
                    TicketError::Conflict
                } else {
                    TicketError::NotFound
                });
            }
            let message = insert_message(&transaction, id, actor, staff, body, now).await?;
            transaction.commit().await.map_err(db_error)?;
            Ok(message)
        })
        .await
    }

    pub async fn set_status(
        &self,
        owner: Option<UserId>,
        id: i64,
        status: TicketStatus,
    ) -> Result<TicketSummary, TicketError> {
        self.bounded(async {
            let transaction = self.pool.connection().begin().await.map_err(db_error)?;
            tickets::Entity::update_many()
                .col_expr(tickets::Column::Status, Expr::value(status.code()))
                .col_expr(
                    tickets::Column::UpdatedAt,
                    Expr::value(DatabaseTimestamp::now_utc().unix_timestamp()),
                )
                .filter(tickets::Column::Id.eq(id))
                .filter(tickets::Column::Status.ne(status.code()))
                .filter(owner_condition(owner))
                .exec(&transaction)
                .await
                .map_err(db_error)?;
            let row = ticket_query(owner)
                .filter(tickets::Column::Id.eq(id))
                .one(&transaction)
                .await
                .map_err(db_error)?
                .ok_or(TicketError::NotFound)?;
            let ticket = decode_ticket(row)?;
            transaction.commit().await.map_err(db_error)?;
            Ok(ticket)
        })
        .await
    }

    async fn target_snapshot(
        &self,
        owner: UserId,
        target: TicketTarget,
    ) -> Result<TicketTargetSnapshot, TicketError> {
        let label = match &target {
            TicketTarget::MerchantService {
                pool_id,
                service_id,
                model,
            } => {
                if *pool_id <= 0
                    || *service_id <= 0
                    || model
                        .as_ref()
                        .is_some_and(|name| !validate_merchant_text(name, 256, false))
                {
                    return Err(TicketError::InvalidTarget);
                }
                match self
                    .merchants
                    .public_catalog_service(*pool_id, *service_id)
                    .await
                {
                    Ok(service) => merchant_target_label(service, model.as_deref())?,
                    Err(MerchantPoolError::NotFound) => {
                        let service = self
                            .merchants
                            .catalog_service(owner, *pool_id, *service_id)
                            .await
                            .map_err(merchant_target_error)?;
                        merchant_target_label(service.into(), model.as_deref())?
                    }
                    Err(error) => return Err(merchant_target_error(error)),
                }
            }
            TicketTarget::PlatformModel { model } => {
                if !validate_merchant_text(model, 256, false) {
                    return Err(TicketError::InvalidTarget);
                }
                let db = self.pool.connection();
                let record = models::Entity::find()
                    .filter(models::Column::Model.eq(model.as_str()))
                    .filter(models::Column::DeletedAt.is_null())
                    .filter(
                        models::Column::Visibility
                            .eq(AdminModelVisibilityRecord::Public.database_value()),
                    )
                    .filter(models::Column::Lifecycle.is_in([
                        AdminModelLifecycleRecord::Active.database_value(),
                        AdminModelLifecycleRecord::Deprecated.database_value(),
                    ]))
                    .one(db)
                    .await
                    .map_err(db_error)?
                    .filter(|candidate| &candidate.model == model)
                    .ok_or(TicketError::InvalidTarget)?;
                let price_exists = model_prices::Entity::find()
                    .select_only()
                    .column(model_prices::Column::Model)
                    .filter(model_prices::Column::Model.eq(model.as_str()))
                    .into_tuple::<String>()
                    .one(db)
                    .await
                    .map_err(db_error)?
                    .is_some_and(|priced| &priced == model);
                if !price_exists {
                    return Err(TicketError::InvalidTarget);
                }
                record.display_name
            }
        };
        Ok(TicketTargetSnapshot { target, label })
    }

    async fn bounded<T>(
        &self,
        operation: impl Future<Output = Result<T, TicketError>>,
    ) -> Result<T, TicketError> {
        timeout(
            self.timeout,
            operation.with_subscriber(NoSubscriber::default()),
        )
        .await
        .map_err(|_| TicketError::Internal)?
    }
}

fn merchant_target_label(
    service: PublicMerchantService,
    model: Option<&str>,
) -> Result<String, TicketError> {
    let label = format!("{} / {}", service.merchant_name, service.name);
    match model {
        Some(model) if service.models.iter().any(|offer| offer.model == model) => {
            Ok(format!("{label} / {model}"))
        }
        Some(_) => Err(TicketError::InvalidTarget),
        None => Ok(label),
    }
}

fn merchant_target_error(error: MerchantPoolError) -> TicketError {
    match error {
        MerchantPoolError::NotFound
        | MerchantPoolError::Forbidden
        | MerchantPoolError::InvalidInput => TicketError::InvalidTarget,
        _ => TicketError::Internal,
    }
}

fn db_error(_: DbErr) -> TicketError {
    TicketError::Internal
}

fn checked_page(cursor: Option<i64>, limit: u64) -> Result<u64, TicketError> {
    if cursor.is_some_and(|id| id <= 0) || !(1..=100).contains(&limit) {
        return Err(TicketError::InvalidInput);
    }
    Ok(limit)
}

fn page_cursor<T>(rows: &mut Vec<T>, limit: u64, id: impl Fn(&T) -> i64) -> Option<i64> {
    if rows.len() as u64 <= limit {
        return None;
    }
    rows.pop();
    rows.last().map(id)
}

fn owner_condition(owner: Option<UserId>) -> Condition {
    match owner {
        Some(owner) => Condition::all().add(tickets::Column::OwnerId.eq(owner.get())),
        None => Condition::all(),
    }
}

fn ticket_query(owner: Option<UserId>) -> sea_orm::Select<tickets::Entity> {
    tickets::Entity::find().filter(owner_condition(owner))
}

fn decode_ticket(row: tickets::Model) -> Result<TicketSummary, TicketError> {
    let target = row
        .target
        .as_deref()
        .map(serde_json::from_str)
        .transpose()
        .map_err(|_| TicketError::Internal)?;
    Ok(TicketSummary {
        id: row.id,
        owner_id: row.owner_id,
        kind: TicketKind::from_code(row.kind)?,
        title: row.title,
        status: TicketStatus::from_code(row.status)?,
        target,
        created_at: row.created_at,
        updated_at: row.updated_at,
    })
}

async fn insert_message(
    transaction: &DatabaseTransaction,
    ticket_id: i64,
    author: UserId,
    staff: bool,
    body: &str,
    now: i64,
) -> Result<TicketMessage, TicketError> {
    messages::ActiveModel {
        ticket_id: Set(ticket_id),
        author_id: Set(author.get()),
        staff: Set(staff),
        body: Set(body.to_owned()),
        created_at: Set(now),
        ..Default::default()
    }
    .insert(transaction)
    .await
    .map(Into::into)
    .map_err(db_error)
}

impl From<messages::Model> for TicketMessage {
    fn from(row: messages::Model) -> Self {
        Self {
            id: row.id,
            author_id: row.author_id,
            staff: row.staff,
            body: row.body,
            created_at: row.created_at,
        }
    }
}

mod tickets {
    use sea_orm::entity::prelude::*;

    #[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
    #[sea_orm(table_name = "support_tickets")]
    pub struct Model {
        #[sea_orm(primary_key)]
        pub id: i64,
        pub owner_id: i64,
        pub kind: i16,
        pub title: String,
        pub status: i16,
        pub target: Option<String>,
        pub reply_count: i64,
        pub created_at: i64,
        pub updated_at: i64,
    }

    #[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
    pub enum Relation {}

    impl ActiveModelBehavior for ActiveModel {}
}

mod messages {
    use sea_orm::entity::prelude::*;

    #[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
    #[sea_orm(table_name = "support_ticket_messages")]
    pub struct Model {
        #[sea_orm(primary_key)]
        pub id: i64,
        pub ticket_id: i64,
        pub author_id: i64,
        pub staff: bool,
        pub body: String,
        pub created_at: i64,
    }

    #[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
    pub enum Relation {}

    impl ActiveModelBehavior for ActiveModel {}
}

#[cfg(test)]
mod tests;
