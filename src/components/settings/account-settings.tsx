interface Props {
  email?: string;
  accessTeamDomain: string;
  preview: boolean;
}

export function AccountSettings({
  email,
  accessTeamDomain,
  preview,
}: Props) {
  const logoutUrl =
    !preview && accessTeamDomain
      ? `https://${accessTeamDomain}/cdn-cgi/access/logout`
      : "";

  return (
    <>
      <div className="settings-row">
        <div>
          <strong>Gmail quản trị</strong>
          <p className="form-help">
            Tài khoản được phép truy cập Vault.
          </p>
        </div>
        <span className="settings-value">
          {preview
            ? "Chế độ xem trước"
            : (email ?? "—")}
        </span>
      </div>

      <div className="settings-row">
        <div>
          <strong>Cloudflare Access</strong>
          <p className="form-help">
            {preview
              ? "Không áp dụng trong chế độ xem trước."
              : `Đã xác thực qua ${accessTeamDomain || "Cloudflare Access"}.`}
          </p>
        </div>
        {logoutUrl ? (
          <a className="secondary-button" href={logoutUrl}>
            Đăng xuất
          </a>
        ) : (
          <span className="settings-value">
            {preview ? "—" : "Chưa cấu hình"}
          </span>
        )}
      </div>
    </>
  );
}
