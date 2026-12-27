import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchBranches } from "../../api/branches";
import { Branch, errorMessage } from "../../types/interface";
import Map from "../../components/Map/Map";
import styles from "./contact.module.scss";

/**
 * Contact page: how to reach the gym - every branch with its address and phone
 */
const Contact = () => {
  const { t } = useTranslation();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchBranches()
      .then((data) => setBranches([...data].sort((a, b) => a.name.localeCompare(b.name))))
      .catch((e) => setError(errorMessage(e, t("loadFailed"))))
      .finally(() => setLoading(false));
  }, [t]);

  return (
    <div className={styles.contactPage}>
      <div className={styles.container}>
        <h1>{t("contactUs")}</h1>
        <p className={styles.intro}>{t("contactIntro")}</p>

        <h2 className={styles.sectionTitle}>{t("ourBranches")}</h2>
        {loading && <p className={styles.intro}>{t("loading")}</p>}
        {error && <p className={styles.error}>{error}</p>}
        {!loading && !error && branches.length === 0 && (
          <p className={styles.intro}>{t("noBranches")}</p>
        )}

        <div className={styles.branches}>
          {branches.map((branch) => (
            <div key={branch._id} className={styles.card}>
              <h3>{branch.name}</h3>
              <p><strong>{t("address")}:</strong> {branch.address}</p>
              <p>
                <strong>{t("phone")}:</strong>{" "}
                <a href={`tel:${branch.phone}`} className={styles.phoneLink}>{branch.phone}</a>
              </p>
            </div>
          ))}
        </div>

        <div className={styles.mapSection}>
          <Map />
        </div>
      </div>
    </div>
  );
};

export default Contact;
