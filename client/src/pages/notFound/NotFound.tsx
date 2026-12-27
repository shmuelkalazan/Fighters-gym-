import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import styles from "./notFound.module.scss";

/**
 * Shown for any URL that does not match a route
 */
const NotFound = () => {
  const { t } = useTranslation();

  return (
    <div className={styles.notFoundPage}>
      <h1 className={styles.code}>404</h1>
      <h2 className={styles.title}>{t("pageNotFound")}</h2>
      <p className={styles.text}>{t("pageNotFoundText")}</p>
      <Link to="/" className={styles.homeLink}>{t("backToHome")}</Link>
    </div>
  );
};

export default NotFound;
