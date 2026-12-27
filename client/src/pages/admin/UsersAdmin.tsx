import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAtomValue } from "jotai";
import { authUserAtom } from "../../state/authAtom";
import { getAuthHeaders, handleResponse } from "../../api/auth";
import { API_URL } from "../../api/config";
import { AdminUser, Role, errorMessage } from "../../types/interface";
import styles from "./UsersAdmin.module.scss";

const ROLE_ORDER: Record<Role, number> = { admin: 0, trainer: 1, user: 2 };
const EMPTY_FORM = { name: "", email: "", password: "" };

const UsersAdmin = () => {
  const { t } = useTranslation();
  const admin = useAtomValue(authUserAtom);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(
    () =>
      fetch(`${API_URL}/users`, { headers: getAuthHeaders() })
        .then(handleResponse)
        .then((data: AdminUser[]) => {
          setUsers(
            [...(data || [])].sort((a, b) => {
              const roleA = ROLE_ORDER[a.role] ?? 3;
              const roleB = ROLE_ORDER[b.role] ?? 3;
              if (roleA !== roleB) return roleA - roleB;
              return (a.name || "").localeCompare(b.name || "");
            })
          );
        })
        .catch((e) => setError(errorMessage(e, t("loadFailed")))),
    [t]
  );

  useEffect(() => {
    // On page refresh the user is still loading - wait for it instead of showing an error
    if (!admin) return;
    if (admin.role !== "admin") return setError(t("adminAccessRequired"));
    setError("");
    load();
  }, [admin, t, load]);

  /** Send a request, then reload the list; shows the server's error message on failure */
  const request = async (url: string, method: string, body: unknown, fallback: string) => {
    try {
      await fetch(url, { method, headers: getAuthHeaders(), body: JSON.stringify(body) }).then(handleResponse);
      setError("");
      await load();
      return true;
    } catch (e) {
      setError(errorMessage(e, fallback));
      return false;
    }
  };

  const save = async () => {
    const ok = editId
      ? await request(
          `${API_URL}/users/${editId}`,
          "PUT",
          { name: form.name, email: form.email, ...(form.password ? { password: form.password } : {}) },
          t("saveFailed")
        )
      : await request(`${API_URL}/users/signup`, "POST", form, t("saveFailed"));
    if (ok) {
      setForm(EMPTY_FORM);
      setEditId(null);
    }
  };

  const remove = (id: string) => {
    if (!confirm(t("deleteUser"))) return;
    return request(`${API_URL}/users/${id}`, "DELETE", undefined, t("deleteFailed"));
  };

  const changeRole = (id: string, role: string) =>
    request(`${API_URL}/users/${id}/role`, "PUT", { role }, t("updateFailed"));

  const togglePaid = (u: AdminUser) =>
    request(`${API_URL}/users/${u._id}/paid`, "PUT", { isPaid: !u.isPaid }, t("updateFailed"));

  if (!admin) return <div className={styles.loading}>{t("loginRequired")}</div>;
  return (
    <div className={styles.container}>
      <div className={styles.backLink}>
        <Link to="/admin" className={styles.link}>{t("backToDashboard")}</Link>
      </div>
      <h2 className={styles.title}>{t("users")}</h2>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.formCard}>
        <div className={styles.formContainer}>
          <input placeholder={t("name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input placeholder={t("emailAddress")} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input placeholder={t("password")} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button onClick={save}>{editId ? t("update") : t("create")}</button>
          {editId && <button onClick={() => { setForm(EMPTY_FORM); setEditId(null); }}>{t("cancel")}</button>}
        </div>
      </div>
      <ul className={styles.list}>
        {users.map((u) => (
          <li key={u._id} className={styles.listItem}>
            <strong>{u.name}</strong>
            <span className={styles.userInfo}>
              {u.email} ({u.role})
              {u.registrationDate && (
                <> | {t("registered")}: {new Date(u.registrationDate).toLocaleDateString()}</>
              )}
            </span>
            <div className={styles.buttonGroup}>
              <button className={styles.button} onClick={() => { setForm({ name: u.name, email: u.email, password: "" }); setEditId(u._id); }}>{t("edit")}</button>
              <button className={styles.button} onClick={() => remove(u._id)}>{t("delete")}</button>
              {u.role === "user" && (
                <button
                  type="button"
                  className={`${styles.paidToggle} ${u.isPaid ? styles.paid : styles.unpaid}`}
                  onClick={() => togglePaid(u)}
                  title={u.isPaid ? t("notPaid") : t("paid")}
                >
                  {u.isPaid ? `✓ ${t("paid")}` : `✗ ${t("notPaid")}`}
                </button>
              )}
              <select value={u.role} onChange={(e) => changeRole(u._id, e.target.value)} className={styles.select}>
                <option value="user">{t("userRole")}</option>
                <option value="trainer">{t("trainerRole")}</option>
                <option value="admin">{t("adminRole")}</option>
              </select>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default UsersAdmin;
