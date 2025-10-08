import { Link } from "react-router-dom";
import styles from "./BreadCrumb.module.css";

export default function Breadcrumb({ items }) {
  // items: [{ label, to }] last item is current
  return (
    <div className={styles.breadcrumb}>
      {items.map((it, i) =>
        it.to ? (
          <span key={i}>
            <Link to={it.to}>{it.label}</Link> ▸{" "}
          </span>
        ) : (
          <span key={i}>{it.label}</span>
        )
      )}
    </div>
  );
}
