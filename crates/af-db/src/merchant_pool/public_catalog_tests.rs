use super::*;

#[tokio::test]
async fn public_pool_requires_all_users_and_filters_unlisted_supply() -> Result<(), Box<dyn Error>>
{
    let fixture = fixture().await?;
    let repository = &fixture.repository;
    let pool_id = fixture.shared_pool;
    let service = publish(&fixture).await?;
    let listing = MerchantListQuery::default();
    assert!(
        repository
            .list_public_pools(listing.clone())
            .await?
            .items
            .is_empty()
    );
    assert!(matches!(
        repository.public_catalog(pool_id, listing.clone()).await,
        Err(MerchantPoolError::NotFound)
    ));
    assert!(matches!(
        repository.public_catalog_providers(pool_id).await,
        Err(MerchantPoolError::NotFound)
    ));
    assert!(matches!(
        repository.public_catalog_service(pool_id, service.id).await,
        Err(MerchantPoolError::NotFound)
    ));

    let access =
        crate::GroupKeyAccessRepository::new(fixture.pool.clone(), Duration::from_secs(5))?;
    access
        .update_policy(
            GroupId::new(1)?,
            crate::GroupKeySelectionMode::AllUsers,
            Vec::new(),
        )
        .await?;
    let pools = repository.list_public_pools(listing.clone()).await?;
    assert_eq!(pools.total, 1);
    assert_eq!(pools.items[0].id, pool_id);
    assert!(
        serde_json::to_value(&pools.items[0])?
            .get("group_id")
            .is_none()
    );
    let catalog = repository.public_catalog(pool_id, listing.clone()).await?;
    assert_eq!(catalog.total, 1);
    let detail = repository
        .public_catalog_service(pool_id, service.id)
        .await?;
    assert_eq!(detail.id, service.id);
    let payload = serde_json::to_string(&detail)?;
    for private in [
        "api.example.com",
        "upstream-private-key",
        "private-upstream-model",
        "price_version",
        "maintenance",
    ] {
        assert!(!payload.contains(private));
    }
    let providers = repository.public_catalog_providers(pool_id).await?;
    assert_eq!(providers.providers[0].model_count, 1);
    let matching = repository
        .public_catalog(
            pool_id,
            MerchantListQuery {
                model: Some("gpt-test".to_owned()),
                provider: Some("[null]".to_owned()),
                ..Default::default()
            },
        )
        .await?;
    assert_eq!(matching.total, 1);

    repository
        .set_service_listing(UserId::new(1)?, service.id, false)
        .await?;
    assert_eq!(
        repository
            .public_catalog(pool_id, listing.clone())
            .await?
            .total,
        0
    );
    assert!(
        repository
            .public_catalog_providers(pool_id)
            .await?
            .providers
            .is_empty()
    );
    assert!(matches!(
        repository.public_catalog_service(pool_id, service.id).await,
        Err(MerchantPoolError::NotFound)
    ));

    access
        .update_policy(
            GroupId::new(1)?,
            crate::GroupKeySelectionMode::DefaultOnly,
            Vec::new(),
        )
        .await?;
    assert!(
        repository
            .list_public_pools(listing)
            .await?
            .items
            .is_empty()
    );
    assert!(matches!(
        repository.public_catalog_providers(pool_id).await,
        Err(MerchantPoolError::NotFound)
    ));
    Ok(())
}
