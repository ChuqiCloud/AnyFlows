use sea_orm::{ConnectionTrait, DbBackend, Statement, TransactionTrait};
use sea_orm_migration::prelude::*;

use super::schema;

const CHALLENGES: &str = "auth_challenges";
const RATE_LIMITS: &str = "auth_challenge_rate_limits";
const NEXT_CHALLENGES: &str = "auth_challenges_email_binding_next";
const NEXT_RATE_LIMITS: &str = "auth_challenge_rate_limits_email_binding_next";

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        update_constraints(manager, true).await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for table in [CHALLENGES, RATE_LIMITS] {
            if manager
                .get_connection()
                .query_one(Statement::from_string(
                    manager.get_database_backend(),
                    format!("SELECT 1 FROM {table} WHERE purpose = 4 LIMIT 1"),
                ))
                .await?
                .is_some()
            {
                return Err(DbErr::Custom(
                    "仍有邮箱绑定验证码或限流记录，无法回退用途约束".to_owned(),
                ));
            }
        }
        update_constraints(manager, false).await
    }
}

async fn update_constraints(
    manager: &SchemaManager<'_>,
    allow_email_binding: bool,
) -> Result<(), DbErr> {
    let backend = manager.get_database_backend();
    if backend == DbBackend::Sqlite {
        let transaction = manager.get_connection().begin().await?;
        let transactional_manager = SchemaManager::new(&transaction);
        rebuild_sqlite(&transactional_manager, allow_email_binding).await?;
        return transaction.commit().await;
    }

    let challenge_purposes = if allow_email_binding {
        "1, 2, 4"
    } else {
        "1, 2"
    };
    let target_purposes = if allow_email_binding { "2, 4" } else { "2" };
    let rate_limit_purposes = if allow_email_binding {
        "1, 2, 3, 4"
    } else {
        "1, 2, 3"
    };
    let suffix = if allow_email_binding {
        "binding"
    } else {
        "legacy"
    };
    let mut challenge_checks = vec![(
        format!("ck_auth_challenges_purpose_{suffix}"),
        format!("purpose IN ({challenge_purposes})"),
    )];
    // MySQL 的 CHECK 不能引用带级联动作的外键列。
    if backend == DbBackend::Postgres {
        challenge_checks.push((
            format!("ck_auth_challenges_purpose_target_{suffix}"),
            format!(
                "(purpose = 1 AND target_user_id IS NULL) OR \
                 (purpose IN ({target_purposes}) AND target_user_id IS NOT NULL)"
            ),
        ));
    }
    replace_purpose_checks(manager, CHALLENGES, challenge_checks).await?;
    replace_purpose_checks(
        manager,
        RATE_LIMITS,
        vec![(
            format!("ck_auth_challenge_rate_limits_purpose_{suffix}"),
            format!("purpose IN ({rate_limit_purposes})"),
        )],
    )
    .await
}

async fn replace_purpose_checks(
    manager: &SchemaManager<'_>,
    table: &str,
    mut new_checks: Vec<(String, String)>,
) -> Result<(), DbErr> {
    let connection = manager.get_connection();
    let backend = manager.get_database_backend();
    // 旧约束名由数据库生成。MySQL 重试时保留已经替换成功的约束。
    let (query, drop_clause, quote) = if backend == DbBackend::Postgres {
        (
            "SELECT conname AS name FROM pg_constraint \
             WHERE conrelid = to_regclass($1) AND contype = 'c' \
             AND pg_get_constraintdef(oid) ILIKE '%purpose%'",
            "DROP CONSTRAINT",
            '"',
        )
    } else {
        (
            "SELECT tc.CONSTRAINT_NAME AS name FROM information_schema.TABLE_CONSTRAINTS tc \
             JOIN information_schema.CHECK_CONSTRAINTS cc \
             ON cc.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA AND cc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME \
             WHERE tc.CONSTRAINT_SCHEMA = DATABASE() AND tc.TABLE_NAME = ? \
             AND tc.CONSTRAINT_TYPE = 'CHECK' AND LOWER(cc.CHECK_CLAUSE) LIKE '%purpose%'",
            "DROP CHECK",
            '`',
        )
    };
    let constraints = connection
        .query_all(Statement::from_sql_and_values(
            backend,
            query,
            [table.into()],
        ))
        .await?;
    let doubled_quote = format!("{quote}{quote}");
    let mut changes = Vec::with_capacity(constraints.len() + new_checks.len());
    for constraint in constraints {
        let name: String = constraint.try_get("", "name")?;
        if let Some(index) = new_checks
            .iter()
            .position(|(expected, _)| expected == &name)
        {
            new_checks.swap_remove(index);
            continue;
        }
        let name = name.replace(quote, &doubled_quote);
        changes.push(format!("{drop_clause} {quote}{name}{quote}"));
    }
    changes.extend(
        new_checks
            .into_iter()
            .map(|(name, check)| format!("ADD CONSTRAINT {name} CHECK ({check})")),
    );
    if changes.is_empty() {
        return Ok(());
    }
    connection
        .execute_unprepared(&format!("ALTER TABLE {table} {}", changes.join(", ")))
        .await?;
    Ok(())
}

async fn rebuild_sqlite(
    manager: &SchemaManager<'_>,
    allow_email_binding: bool,
) -> Result<(), DbErr> {
    schema::create_auth_challenge_table(manager, Alias::new(NEXT_CHALLENGES), allow_email_binding)
        .await?;
    schema::create_rate_limit_table(
        manager,
        Alias::new(NEXT_RATE_LIMITS),
        true,
        allow_email_binding,
    )
    .await?;
    copy_and_replace_sqlite(
        manager,
        CHALLENGES,
        NEXT_CHALLENGES,
        "id, purpose, subject_fingerprint, secret_digest, target_user_id, attempts, max_attempts, version, issued_at, expires_at, next_send_at, consumed_at, created_at, updated_at",
    )
    .await?;
    copy_and_replace_sqlite(
        manager,
        RATE_LIMITS,
        NEXT_RATE_LIMITS,
        "id, purpose, scope, fingerprint, window_started_at, attempts, created_at, updated_at",
    )
    .await?;
    schema::create_auth_challenge_indexes(manager).await?;
    schema::create_rate_limit_index(manager).await
}

async fn copy_and_replace_sqlite(
    manager: &SchemaManager<'_>,
    table: &str,
    next: &str,
    columns: &str,
) -> Result<(), DbErr> {
    let connection = manager.get_connection();
    connection
        .execute_unprepared(&format!(
            "INSERT INTO {next} ({columns}) SELECT {columns} FROM {table}"
        ))
        .await?;
    connection
        .execute_unprepared(&format!("DROP TABLE {table}"))
        .await?;
    connection
        .execute_unprepared(&format!("ALTER TABLE {next} RENAME TO {table}"))
        .await?;
    Ok(())
}
