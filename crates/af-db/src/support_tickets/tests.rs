use std::error::Error;

use af_domain::UserId;

use super::*;
use crate::{DatabaseOptions, MigrationOptions};

#[tokio::test]
async fn merchant_support_ticket_owner_scope_and_message_cursor() -> Result<(), Box<dyn Error>> {
    let pool = crate::connect_and_migrate(
        &DatabaseOptions::new("sqlite::memory:")?,
        MigrationOptions::default(),
    )
    .await?;
    let repo = SupportTicketRepository::new(pool.clone(), Duration::from_secs(5));
    let owner = UserId::new(1)?;
    let other = UserId::new(2)?;
    let staff = UserId::new(3)?;
    let ticket = repo
        .create(
            owner,
            TicketCreate {
                kind: TicketKind::Support,
                title: " Test ticket ".to_owned(),
                body: " Initial request ".to_owned(),
                target: None,
            },
        )
        .await?;
    let id = ticket.ticket.id;
    assert_eq!(ticket.ticket.title, "Test ticket");
    assert_eq!(ticket.messages[0].body, "Initial request");
    assert!(!ticket.messages[0].staff);
    assert!(matches!(
        repo.detail(Some(other), id, None, 1).await,
        Err(TicketError::NotFound)
    ));
    assert!(matches!(
        repo.reply(other, false, id, "No access".to_owned()).await,
        Err(TicketError::NotFound)
    ));
    assert!(matches!(
        repo.set_status(Some(other), id, TicketStatus::Closed).await,
        Err(TicketError::NotFound)
    ));

    let reply = repo
        .reply(staff, true, id, "Staff reply".to_owned())
        .await?;
    assert!(reply.staff);
    let first = repo.detail(Some(owner), id, None, 1).await?;
    assert_eq!(first.next_after_id, Some(ticket.messages[0].id));
    let last = repo.detail(Some(owner), id, first.next_after_id, 1).await?;
    assert_eq!(last.messages[0].id, reply.id);
    assert_eq!(last.next_after_id, None);

    let closed = repo.set_status(None, id, TicketStatus::Closed).await?;
    assert_eq!(closed.status, TicketStatus::Closed);
    assert!(matches!(
        repo.reply(owner, false, id, "Closed".to_owned()).await,
        Err(TicketError::Conflict)
    ));
    assert!(
        repo.list(Some(owner), Some(TicketStatus::Open), None, 1)
            .await?
            .items
            .is_empty()
    );
    assert_eq!(
        repo.list(None, Some(TicketStatus::Closed), None, 1)
            .await?
            .items[0]
            .id,
        id
    );

    let reopened = repo.set_status(Some(owner), id, TicketStatus::Open).await?;
    assert_eq!(reopened.status, TicketStatus::Open);
    assert!(
        repo.reply(owner, false, id, "Reopened".to_owned())
            .await
            .is_ok()
    );
    pool.close().await?;
    Ok(())
}

#[tokio::test]
async fn merchant_support_report_requires_a_visible_target() -> Result<(), Box<dyn Error>> {
    let pool = crate::connect_and_migrate(
        &DatabaseOptions::new("sqlite::memory:")?,
        MigrationOptions::default(),
    )
    .await?;
    let repo = SupportTicketRepository::new(pool.clone(), Duration::from_secs(5));
    let owner = UserId::new(1)?;
    let write = |target| TicketCreate {
        kind: TicketKind::Report,
        title: "Report".to_owned(),
        body: "Steps to reproduce".to_owned(),
        target,
    };
    assert!(matches!(
        repo.create(owner, write(None)).await,
        Err(TicketError::InvalidInput)
    ));
    assert!(matches!(
        repo.create(
            owner,
            write(Some(TicketTarget::PlatformModel {
                model: "missing-model".to_owned()
            })),
        )
        .await,
        Err(TicketError::InvalidTarget)
    ));
    assert!(matches!(
        repo.create(
            owner,
            write(Some(TicketTarget::MerchantService {
                pool_id: 100,
                service_id: 100,
                model: None
            })),
        )
        .await,
        Err(TicketError::InvalidTarget)
    ));
    assert!(repo.list(None, None, None, 100).await?.items.is_empty());
    pool.close().await?;
    Ok(())
}
