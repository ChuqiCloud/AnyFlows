use std::sync::Arc;

use af_account::SystemSecretCipher;
use af_db::{EmailSettingsRepository, MerchantPoolRepository, SiteSettingsRepository};

use crate::{EmailDelivery, EmailDeliveryRequest, email_template::EmailTemplateKind};

#[derive(Clone)]
pub struct MerchantReviewEmail {
    settings: EmailSettingsRepository,
    site_settings: SiteSettingsRepository,
    cipher: SystemSecretCipher,
    delivery: Arc<dyn EmailDelivery>,
}

pub(super) enum MerchantReviewNotice {
    Application {
        merchant_name: String,
    },
    Service {
        merchant_id: i64,
        service_name: String,
        model_count: usize,
    },
}

impl MerchantReviewEmail {
    #[must_use]
    pub fn new(
        settings: EmailSettingsRepository,
        site_settings: SiteSettingsRepository,
        cipher: SystemSecretCipher,
        delivery: Arc<dyn EmailDelivery>,
    ) -> Self {
        Self {
            settings,
            site_settings,
            cipher,
            delivery,
        }
    }

    pub(super) fn notify(&self, merchants: MerchantPoolRepository, notice: MerchantReviewNotice) {
        let mail = self.clone();
        // The review has already been committed. SMTP latency and failure stay off the submit path.
        tokio::spawn(async move {
            mail.send(&merchants, notice).await;
        });
    }

    async fn send(&self, merchants: &MerchantPoolRepository, notice: MerchantReviewNotice) {
        let settings = match self.settings.settings().await {
            Ok(settings) => settings,
            Err(error) => {
                tracing::warn!(%error, "读取商户审核邮件设置失败");
                return;
            }
        };
        if !settings.delivery_ready() {
            return;
        }
        let recipients = match self.settings.active_admin_recipients().await {
            Ok(recipients) => recipients,
            Err(error) => {
                tracing::warn!(%error, "读取商户审核邮件收件人失败");
                return;
            }
        };
        if recipients.is_empty() {
            return;
        }

        let (review_type, merchant_name, service_name, model_count, tab, mut body) = match notice {
            MerchantReviewNotice::Application { merchant_name } => {
                let body = format!("商户「{merchant_name}」已提交入驻申请，请审核。");
                (
                    "商户入驻",
                    merchant_name,
                    String::new(),
                    String::new(),
                    "merchants",
                    body,
                )
            }
            MerchantReviewNotice::Service {
                merchant_id,
                service_name,
                model_count,
            } => {
                let merchant_name = match merchants.get_merchant(merchant_id).await {
                    Ok(merchant) => merchant.name,
                    Err(error) => {
                        tracing::warn!(%error, merchant_id, "读取待审服务所属商户失败");
                        format!("商户 #{merchant_id}")
                    }
                };
                let body = format!(
                    "「{merchant_name}」提交了服务「{service_name}」的上架申请，涉及 {model_count} 个模型，请审核。"
                );
                (
                    "服务上架",
                    merchant_name,
                    service_name,
                    model_count.to_string(),
                    "services",
                    body,
                )
            }
        };
        let review_url = match self.site_settings.settings().await {
            Ok(site) => merchant_review_url(site.public_base_url(), tab),
            Err(error) => {
                tracing::warn!(%error, "读取商户审核邮件的站点地址失败");
                String::new()
            }
        };
        if review_url.is_empty() {
            body.push_str("\n\n请在后台的商户共享池查看待审申请。");
        } else {
            body.push_str("\n\n打开待审列表：");
            body.push_str(&review_url);
        }
        let values = [
            ("review_type", review_type),
            ("merchant_name", merchant_name.as_str()),
            ("service_name", service_name.as_str()),
            ("model_count", model_count.as_str()),
            ("review_url", review_url.as_str()),
        ];

        let subject = format!("AnyFlows {review_type}待审核");
        for recipient in recipients {
            match EmailDeliveryRequest::from_record(
                &settings,
                &self.cipher,
                recipient,
                subject.clone(),
                body.clone(),
                EmailTemplateKind::MerchantReview,
                &values,
            ) {
                Ok(request) => {
                    if let Err(error) = self.delivery.send(request).await {
                        tracing::warn!(%error, review_type, "商户审核邮件投递失败");
                    }
                }
                Err(error) => tracing::warn!(%error, review_type, "无法生成商户审核邮件"),
            }
        }
    }
}

fn merchant_review_url(base: Option<&str>, tab: &str) -> String {
    base.map_or_else(String::new, |base| {
        let base = base.trim_end_matches('/');
        format!("{base}/console/system-settings/merchant-pool?tab={tab}")
    })
}

#[cfg(test)]
mod tests {
    use super::merchant_review_url;

    #[test]
    fn merchant_review_url_preserves_the_site_prefix_and_selects_the_queue() {
        assert_eq!(
            merchant_review_url(Some("https://example.com/gateway/"), "services"),
            "https://example.com/gateway/console/system-settings/merchant-pool?tab=services"
        );
        assert!(merchant_review_url(None, "merchants").is_empty());
    }
}
