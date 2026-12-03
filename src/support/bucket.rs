use std::fmt::Write;
use std::time::Duration;

use aws_sdk_s3::config::{BehaviorVersion, Credentials, Region};
use aws_sdk_s3::presigning::PresigningConfig;
use laravel::config::filesystems::DiskConfig;

pub enum Disposition<'a> {
    Inline,
    Attachment { name: &'a str },
}

// `storage::temporary_url` can't sign the S3 response headers, and without them the bucket would
// send every object with the type and disposition the browser gave it at upload. Signing offline,
// with the default disk's own settings, never touches the network, so tests need no bucket.
pub async fn temporary_url(
    path: &str,
    expires_in: Duration,
    content_type: &str,
    disposition: Disposition<'_>,
) -> laravel::Result<String> {
    let filesystems = &laravel::config().filesystems;
    let Some(DiskConfig::S3(disk)) = filesystems.disks.get(&filesystems.default) else {
        return Err(laravel::Error::msg(
            "the default disk must be an S3 bucket to sign its URLs",
        ));
    };
    let Some(credentials) = &disk.credentials else {
        return Err(laravel::Error::msg(
            "the S3 disk needs AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY",
        ));
    };
    let mut config = aws_sdk_s3::Config::builder()
        .behavior_version(BehaviorVersion::latest())
        .region(Region::new(disk.region.clone()))
        .credentials_provider(Credentials::new(
            &credentials.access_key,
            &credentials.secret_key,
            credentials.session_token.clone(),
            None,
            "filesystems",
        ))
        .force_path_style(disk.path_style);
    if let Some(endpoint) = &disk.endpoint {
        config = config.endpoint_url(endpoint);
    }

    let request = aws_sdk_s3::Client::from_conf(config.build())
        .get_object()
        .bucket(&disk.bucket)
        .key(path)
        .response_content_type(content_type)
        .response_content_disposition(disposition.header_value())
        .presigned(PresigningConfig::expires_in(expires_in)?)
        .await?;
    Ok(request.uri().to_owned())
}

impl Disposition<'_> {
    // RFC 6266: an ASCII `filename` for every browser and the exact UTF-8 name in `filename*`.
    fn header_value(&self) -> String {
        let Self::Attachment { name } = self else {
            return "inline".to_owned();
        };
        let fallback: String = name
            .chars()
            .map(|c| {
                if c.is_ascii_graphic() && !matches!(c, '"' | '\\' | '%') || c == ' ' {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let mut value = format!("attachment; filename=\"{fallback}\"; filename*=UTF-8''");
        for byte in name.bytes() {
            if byte.is_ascii_alphanumeric() || b"!#$&+-.^_`|~".contains(&byte) {
                value.push(byte as char);
            } else {
                let _ = write!(value, "%{byte:02X}");
            }
        }
        value
    }
}
