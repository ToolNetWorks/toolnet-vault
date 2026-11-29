interface Props {
  version: string;
}

const repositoryUrl = "https://github.com/ToolNetWorks/toolnet-vault";

export function AppInfoSettings({ version }: Props) {
  return (
    <>
      <div className="settings-row">
        <div>
          <strong>Phiên bản</strong>
          <p className="form-help">
            ToolNet Vault {version}
          </p>
        </div>
        <span className="settings-value">v{version}</span>
      </div>

      <div className="settings-row">
        <div>
          <strong>Mã nguồn</strong>
          <p className="form-help">
            Kho repository công khai trên GitHub.
          </p>
        </div>
        <a
          className="secondary-button"
          href={repositoryUrl}
          rel="noreferrer"
        >
          GitHub
        </a>
      </div>

      <p className="form-help">
        Mã hóa AES-256-GCM · Argon2id.
      </p>
    </>
  );
}
