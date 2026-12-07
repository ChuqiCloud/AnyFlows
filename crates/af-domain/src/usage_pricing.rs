/// 请求实际应用的倍率。百万分比整数 `1_000_000` 表示一倍。
#[derive(Clone, Copy, Debug, Eq, PartialEq, serde::Deserialize, serde::Serialize)]
#[serde(tag = "source", rename_all = "snake_case", deny_unknown_fields)]
pub enum AppliedPricingRatios {
    Platform {
        group_micros: i64,
        group_model_micros: i64,
        peak_micros: i64,
    },
    Merchant {
        sales_micros: i64,
    },
}

impl AppliedPricingRatios {
    #[must_use]
    pub const fn is_valid(self) -> bool {
        match self {
            Self::Platform {
                group_micros,
                group_model_micros,
                peak_micros,
            } => group_micros >= 0 && group_model_micros >= 0 && peak_micros >= 0,
            Self::Merchant { sales_micros } => sales_micros > 0,
        }
    }
}
