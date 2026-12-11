use sea_orm_migration::prelude::*;

use super::iden::users;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        if manager.has_column("users", "email_admin_reminders").await? {
            return Ok(());
        }
        manager
            .alter_table(
                Table::alter()
                    .table(users::Entity)
                    .add_column(
                        ColumnDef::new(Alias::new("email_admin_reminders"))
                            .boolean()
                            .not_null()
                            .default(true),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(users::Entity)
                    .drop_column(Alias::new("email_admin_reminders"))
                    .to_owned(),
            )
            .await
    }
}
