import { LockKeyhole } from "lucide-react";
import { ModuleHeader, styles } from "./shared";

export function ModuleAccessDenied({ title }: { title: string }) {
  return (
    <div className={styles.page}>
      <ModuleHeader
        title={title}
        description="Cette section n’est pas disponible pour votre niveau d’accès."
      />
      <div className={styles.empty}>
        <LockKeyhole aria-hidden="true" />
        <strong>Accès non autorisé</strong>
        <span>Demandez à un administrateur si vos responsabilités ont changé.</span>
      </div>
    </div>
  );
}
