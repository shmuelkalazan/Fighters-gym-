import { FormEvent, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { authUserAtom } from "../../state/authAtom";
import { updateProfile, ProfileUpdate } from "../../api/auth";
import { errorMessage } from "../../types/interface";
import styles from "../auth/Login/login.module.scss";

/**
 * Profile page: the logged-in user can change their name, email and password,
 * and see their membership (payment) status
 */
const Profile = () => {
  const { t } = useTranslation();
  const [user, setUser] = useAtom(authUserAtom);
  const [form, setForm] = useState({ name: "", email: "", currentPassword: "", newPassword: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  // Fill the form once the user is loaded (also after a page refresh)
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: user.name, email: user.email }));
  }, [user]);

  if (!user) return <div className={styles.loginPage}>{t("loginRequired")}</div>;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const payload: ProfileUpdate = { name: form.name, email: form.email };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      const updated = await updateProfile(payload);
      setUser({ ...user, ...updated });
      setForm((f) => ({ ...f, currentPassword: "", newPassword: "" }));
      setSuccess(t("profileUpdated"));
    } catch (err) {
      setError(errorMessage(err, t("updateFailed")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.loginPage}>
      <div className={styles.loginCard}>
        <h1>{t("myProfile")}</h1>
        {user.role === "user" && (
          <p className={styles.subtitle}>
            {t("membership")}: <strong>{user.isPaid ? t("paid") : t("notPaid")}</strong>
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.inputGroup}>
            <input
              type="text"
              placeholder={t("name")}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className={styles.inputGroup}>
            <input
              type="email"
              placeholder={t("emailAddress")}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <p className={styles.subtitle}>{t("changePasswordHint")}</p>
          <div className={styles.inputGroup}>
            <input
              type="password"
              placeholder={t("currentPassword")}
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
              required={!!form.newPassword}
              autoComplete="current-password"
            />
          </div>
          <div className={styles.inputGroup}>
            <input
              type="password"
              placeholder={t("newPassword")}
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              minLength={6}
              autoComplete="new-password"
            />
          </div>

          {error && <p className={`${styles.subtitle} ${styles.error}`}>{error}</p>}
          {success && <p className={styles.subtitle}>{success}</p>}

          <button className={styles.loginBtn} type="submit" disabled={saving}>
            {saving ? t("saving") : t("saveChanges")}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
