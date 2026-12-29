"use client";

import {
  type Paginated,
  type StaffMedia,
  type StaffRoomDetail,
  type StaffRoomSummary,
  staffMediaSchema,
  staffRoomDetailSchema,
  staffRoomListSchema,
} from "@venuepilot/contracts";
import { ImagePlus, Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";
import { useDashboardSession } from "@/features/dashboard/core/session-context";
import { staffRequest } from "@/services/staff-api";
import ops from "./operations.module.css";
import { operationalError, queryString, staffMutation, useStaffResource } from "./resource";
import {
  ActionDialog,
  ModuleBadge,
  ModuleHeader,
  Pagination,
  ResourceState,
  styles,
} from "./shared";

const publicationLabels = {
  DRAFT: "Brouillon",
  PUBLISHED: "Publié",
  ARCHIVED: "Archivé",
} as const;

const intensityLabels = {
  LOW: "Douce",
  MEDIUM: "Soutenue",
  HIGH: "Intense",
} as const;

const maximumMediaBytes = 25 * 1024 * 1024;

type MediaAction =
  | { kind: "add" }
  | { kind: "edit"; media: StaffMedia }
  | { kind: "delete"; media: StaffMedia };

function publicationTone(status: StaffRoomSummary["publicationStatus"]) {
  if (status === "PUBLISHED") return "success" as const;
  if (status === "DRAFT") return "warning" as const;
  return "neutral" as const;
}

function roomHref(searchParams: URLSearchParams, roomId: string): string {
  const next = new URLSearchParams(searchParams);
  next.set("room", roomId);
  return `/dashboard/rooms?${next.toString()}`;
}

export function RoomsPage() {
  const { can } = useDashboardSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("query") ?? "";
  const publicationStatus = searchParams.get("publicationStatus") ?? "";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const selectedRoomId = searchParams.get("room");
  const canRead = can("catalogue:read");
  const canWrite = can("catalogue:write");
  const list = useStaffResource<Paginated<StaffRoomSummary>>(
    canRead ? `/staff/rooms${queryString({ query, publicationStatus, page, pageSize: 24 })}` : null,
    staffRoomListSchema
  );
  const detail = useStaffResource<StaffRoomDetail>(
    canRead && selectedRoomId ? `/staff/rooms/${encodeURIComponent(selectedRoomId)}` : null,
    staffRoomDetailSchema
  );
  const [mediaAction, setMediaAction] = useState<MediaAction | null>(null);
  const [pending, setPending] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  function setFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    router.replace(
      `/dashboard/rooms${queryString({
        query: String(form.get("query") ?? ""),
        publicationStatus: String(form.get("publicationStatus") ?? ""),
      })}`
    );
  }

  async function updateRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail.data || !canWrite) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMutationError(null);
    try {
      await staffMutation(`/staff/rooms/${detail.data.id}`, "PATCH", {
        version: detail.data.version,
        category: String(form.get("category") ?? ""),
        intensity: String(form.get("intensity") ?? "") || null,
        successRate:
          String(form.get("successRate") ?? "") === "" ? null : Number(form.get("successRate")),
        publicationStatus: String(form.get("publicationStatus") ?? "DRAFT"),
        displayOrder: Number(form.get("displayOrder") ?? 0),
        translations: ["fr", "en", "ar"].map((locale) => ({
          locale,
          name: String(form.get(`name_${locale}`) ?? ""),
          synopsis: String(form.get(`synopsis_${locale}`) ?? ""),
          description: String(form.get(`description_${locale}`) ?? ""),
          seoDescription: String(form.get(`seoDescription_${locale}`) ?? ""),
          expectations: lines(String(form.get(`expectations_${locale}`) ?? "")),
          suitabilityNotes: lines(String(form.get(`suitabilityNotes_${locale}`) ?? "")),
        })),
      });
      setAnnouncement("Le contenu de la salle a été enregistré.");
      detail.refresh();
      list.refresh();
    } catch (caught) {
      setMutationError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  async function submitMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail.data || !mediaAction || !canWrite) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMutationError(null);
    try {
      if (mediaAction.kind === "add") {
        const file = form.get("file");
        if (file instanceof File && file.size > 0) {
          if (file.size > maximumMediaBytes) {
            setMutationError("Le fichier dépasse la limite de 25 Mo acceptée par le serveur.");
            return;
          }
          const upload = new FormData();
          upload.set("file", file);
          upload.set("altFr", String(form.get("alt_fr") ?? ""));
          upload.set("altEn", String(form.get("alt_en") ?? ""));
          upload.set("altAr", String(form.get("alt_ar") ?? ""));
          const posterUrl = String(form.get("posterUrl") ?? "");
          if (posterUrl) upload.set("posterUrl", posterUrl);
          upload.set("isHero", String(form.get("isHero") === "on"));
          await staffRequest(`/staff/rooms/${detail.data.id}/media/upload`, staffMediaSchema, {
            method: "POST",
            body: upload,
          });
          setAnnouncement("Le fichier a été envoyé et ajouté à la salle.");
        } else {
          const url = String(form.get("url") ?? "").trim();
          if (!url) {
            setMutationError("Choisissez un fichier ou indiquez l’URL d’un média déjà stocké.");
            return;
          }
          await staffMutation(`/staff/rooms/${detail.data.id}/media`, "POST", {
            kind: String(form.get("kind") ?? "IMAGE"),
            url,
            posterUrl: String(form.get("posterUrl") ?? "") || undefined,
            alt: {
              fr: String(form.get("alt_fr") ?? ""),
              en: String(form.get("alt_en") ?? ""),
              ar: String(form.get("alt_ar") ?? ""),
            },
            isHero: form.get("isHero") === "on",
          });
          setAnnouncement("Le média déjà stocké a été ajouté à la salle.");
        }
      } else if (mediaAction.kind === "edit") {
        await staffMutation(
          `/staff/rooms/${detail.data.id}/media/${mediaAction.media.id}`,
          "PATCH",
          {
            version: mediaAction.media.version,
            sortOrder: Number(form.get("sortOrder") ?? 0),
            isHero: form.get("isHero") === "on",
            alt: {
              fr: String(form.get("alt_fr") ?? ""),
              en: String(form.get("alt_en") ?? ""),
              ar: String(form.get("alt_ar") ?? ""),
            },
          }
        );
        setAnnouncement("Les métadonnées du média ont été enregistrées.");
      } else {
        await staffMutation(
          `/staff/rooms/${detail.data.id}/media/${mediaAction.media.id}`,
          "DELETE"
        );
        setAnnouncement("Le média a été retiré de la salle.");
      }
      setMediaAction(null);
      detail.refresh();
      list.refresh();
    } catch (caught) {
      setMutationError(operationalError(caught));
    } finally {
      setPending(false);
    }
  }

  if (!canRead) {
    return <NoAccess title="Salles" />;
  }

  const rooms = list.data?.items ?? [];
  const eagerImageRoomId = rooms.find((room) => room.heroMedia)?.id;
  return (
    <div className={styles.page}>
      <ModuleHeader
        title="Salles & contenu"
        description="Gérez les informations publiques et les médias issus de la base. Capacité, durée et identifiants restent en lecture seule ici."
      />

      <form className={`${ops.toolbar} ${ops.toolbarCompact}`} onSubmit={setFilters}>
        <label className={styles.field} htmlFor="rooms-query">
          <span>Rechercher</span>
          <input
            className={styles.input}
            id="rooms-query"
            name="query"
            type="search"
            defaultValue={query}
            autoComplete="off"
            placeholder="Nom, catégorie ou identifiant…"
          />
        </label>
        <label className={styles.field} htmlFor="rooms-publication">
          <span>Publication</span>
          <select
            className={styles.select}
            id="rooms-publication"
            name="publicationStatus"
            defaultValue={publicationStatus}
          >
            <option value="">Tous les états</option>
            <option value="PUBLISHED">Publié</option>
            <option value="DRAFT">Brouillon</option>
            <option value="ARCHIVED">Archivé</option>
          </select>
        </label>
        <button className={`${styles.button} ${styles.primary}`} type="submit">
          Filtrer
        </button>
      </form>

      {announcement ? (
        <p className={ops.noticeSuccess} role="status">
          {announcement}
        </p>
      ) : null}
      {mutationError && !mediaAction ? (
        <p className={styles.error} role="alert">
          {mutationError}
        </p>
      ) : null}

      <ResourceState
        loading={list.loading}
        error={list.error}
        empty={rooms.length === 0}
        emptyTitle="Aucune salle trouvée"
        emptyMessage="Modifiez les filtres pour retrouver le contenu recherché."
        retry={list.refresh}
      >
        <div>
          <div className={ops.roomGrid}>
            {rooms.map((room) => (
              <article className={ops.roomCard} key={room.id}>
                <div className={ops.roomHero}>
                  {room.heroMedia ? (
                    <Image
                      src={room.heroMedia.posterUrl ?? room.heroMedia.url}
                      alt={room.heroMedia.alt.fr || ""}
                      fill
                      unoptimized
                      loading={room.id === eagerImageRoomId ? "eager" : "lazy"}
                      fetchPriority={room.id === eagerImageRoomId ? "high" : "auto"}
                      sizes="(max-width: 680px) 100vw, (max-width: 1100px) 50vw, 33vw"
                    />
                  ) : (
                    <span className={ops.roomHeroFallback}>Aucun visuel principal</span>
                  )}
                </div>
                <div className={ops.roomHeading}>
                  <div>
                    <h2>{room.name}</h2>
                    <p>{room.category}</p>
                  </div>
                  <ModuleBadge
                    label={publicationLabels[room.publicationStatus]}
                    tone={publicationTone(room.publicationStatus)}
                  />
                </div>
                <div className={ops.facts}>
                  <span>
                    {room.minPlayers}–{room.maxPlayers} joueurs
                  </span>
                  <span>{room.durationMinutes} min</span>
                  <span>
                    {room.intensity ? intensityLabels[room.intensity] : "Intensité non renseignée"}
                  </span>
                </div>
                <Link className={ops.plainLink} href={roomHref(searchParams, room.id)}>
                  Ouvrir le contenu
                </Link>
              </article>
            ))}
          </div>
          {list.data ? (
            <Pagination
              page={list.data.page}
              pageSize={list.data.pageSize}
              total={list.data.total}
              onPage={(nextPage) =>
                router.replace(
                  `/dashboard/rooms${queryString({ query, publicationStatus, page: nextPage })}`
                )
              }
            />
          ) : null}
        </div>
      </ResourceState>

      {selectedRoomId ? (
        <ResourceState
          loading={detail.loading}
          error={detail.error}
          empty={!detail.data}
          emptyTitle="Salle introuvable"
          emptyMessage="Cette salle n’est plus disponible."
          retry={detail.refresh}
        >
          {detail.data ? (
            <section className={ops.sectionStack} aria-labelledby="room-editor-title">
              <div className={ops.detailHeading}>
                <div>
                  <h2 id="room-editor-title">Modifier · {detail.data.name}</h2>
                  <p>
                    Identifiant public&nbsp;: <span className={ops.mono}>{detail.data.slug}</span>
                  </p>
                </div>
                <Link className={styles.button} href="/dashboard/rooms">
                  Fermer
                </Link>
              </div>
              <RoomEditor
                room={detail.data}
                canWrite={canWrite}
                pending={pending}
                onSubmit={updateRoom}
              />
              <section className={styles.panel} aria-labelledby="room-media-title">
                <header className={styles.panelHeader}>
                  <div>
                    <h3 className={styles.panelTitle} id="room-media-title">
                      Médias
                    </h3>
                    <p className={styles.panelMeta}>
                      Envoyez un fichier validé vers le stockage géré ou référencez un média HTTPS
                      déjà approuvé.
                    </p>
                  </div>
                  {canWrite ? (
                    <button
                      className={`${styles.button} ${styles.primary}`}
                      type="button"
                      onClick={() => {
                        setMutationError(null);
                        setMediaAction({ kind: "add" });
                      }}
                    >
                      <ImagePlus aria-hidden="true" />
                      Ajouter
                    </button>
                  ) : null}
                </header>
                <div className={styles.panelBody}>
                  {detail.data.media.length ? (
                    <div className={ops.mediaGrid}>
                      {detail.data.media.map((media) => (
                        <MediaCard
                          key={media.id}
                          media={media}
                          canWrite={canWrite}
                          onAction={(action) => {
                            setMutationError(null);
                            setMediaAction(action);
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className={styles.help}>Aucun média enregistré pour cette salle.</p>
                  )}
                </div>
              </section>
            </section>
          ) : null}
        </ResourceState>
      ) : null}

      <ActionDialog
        open={mediaAction !== null}
        title={
          mediaAction?.kind === "add"
            ? "Ajouter un média"
            : mediaAction?.kind === "edit"
              ? "Modifier le média"
              : "Retirer le média"
        }
        description={
          mediaAction?.kind === "delete"
            ? "Le média sera retiré de cette salle. Le serveur applique les règles de stockage en vigueur."
            : undefined
        }
        submitLabel={mediaAction?.kind === "delete" ? "Retirer" : "Enregistrer"}
        danger={mediaAction?.kind === "delete"}
        pending={pending}
        error={mutationError}
        onClose={() => setMediaAction(null)}
        onSubmit={submitMedia}
      >
        {mediaAction?.kind === "add" ? <NewMediaFields /> : null}
        {mediaAction?.kind === "edit" ? <EditMediaFields media={mediaAction.media} /> : null}
        {mediaAction?.kind === "delete" ? (
          <p className={styles.notice}>
            Cette action retire uniquement la référence de média autorisée par l’API.
          </p>
        ) : null}
      </ActionDialog>
    </div>
  );
}

function NoAccess({ title }: { title: string }) {
  return (
    <div className={styles.page}>
      <ModuleHeader
        title={title}
        description="Cette section n’est pas disponible pour votre niveau d’accès."
      />
      <div className={styles.empty}>
        <strong>Accès non autorisé</strong>
        <span>Demandez à un administrateur si vos responsabilités ont changé.</span>
      </div>
    </div>
  );
}

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function RoomEditor({
  room,
  canWrite,
  pending,
  onSubmit,
}: {
  room: StaffRoomDetail;
  canWrite: boolean;
  pending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const translations = new Map(
    room.translations.map((translation) => [translation.locale, translation])
  );
  return (
    <form className={ops.sectionStack} onSubmit={onSubmit} key={`${room.id}-${room.version}`}>
      <section className={ops.formSection}>
        <div>
          <h3 className={ops.sectionHeading}>Informations de catalogue</h3>
          <p className={ops.sectionCopy}>
            Les règles de capacité et de durée sont affichées sans être redéfinies.
          </p>
        </div>
        <dl className={ops.dataList}>
          <div>
            <dt>Capacité</dt>
            <dd>
              {room.minPlayers}–{room.maxPlayers} joueurs
            </dd>
          </div>
          <div>
            <dt>Durée</dt>
            <dd>{room.durationMinutes} minutes</dd>
          </div>
          <div>
            <dt>Groupe opérationnel</dt>
            <dd>{room.operationalGroupKey ?? "Non défini"}</dd>
          </div>
          <div>
            <dt>Version</dt>
            <dd>{room.version}</dd>
          </div>
        </dl>
        <div className={ops.formGrid}>
          <label className={styles.field}>
            <span>Catégorie</span>
            <input
              className={styles.input}
              name="category"
              defaultValue={room.category}
              required
              disabled={!canWrite}
            />
          </label>
          <label className={styles.field}>
            <span>Intensité</span>
            <select
              className={styles.select}
              name="intensity"
              defaultValue={room.intensity ?? ""}
              disabled={!canWrite}
            >
              <option value="">Non renseignée</option>
              <option value="LOW">Douce</option>
              <option value="MEDIUM">Soutenue</option>
              <option value="HIGH">Intense</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Taux de réussite (%)</span>
            <input
              className={styles.input}
              name="successRate"
              type="number"
              min="0"
              max="100"
              step="0.1"
              defaultValue={room.successRate ?? ""}
              disabled={!canWrite}
            />
          </label>
          <label className={styles.field}>
            <span>Ordre d’affichage</span>
            <input
              className={styles.input}
              name="displayOrder"
              type="number"
              step="1"
              defaultValue={room.displayOrder}
              required
              disabled={!canWrite}
            />
          </label>
          <label className={`${styles.field} ${ops.full}`}>
            <span>Publication</span>
            <select
              className={styles.select}
              name="publicationStatus"
              defaultValue={room.publicationStatus}
              disabled={!canWrite}
            >
              <option value="DRAFT">Brouillon</option>
              <option value="PUBLISHED">Publié</option>
              <option value="ARCHIVED">Archivé</option>
            </select>
          </label>
        </div>
      </section>
      {(["fr", "en", "ar"] as const).map((locale) => {
        const translation = translations.get(locale);
        return (
          <fieldset
            className={ops.formSection}
            key={locale}
            disabled={!canWrite}
            dir={locale === "ar" ? "rtl" : "ltr"}
          >
            <legend className={ops.sectionHeading}>
              {locale === "fr" ? "Français" : locale === "en" ? "English" : "العربية"}
            </legend>
            <div className={ops.formGrid}>
              <label className={`${styles.field} ${ops.full}`}>
                <span>Nom</span>
                <input
                  className={styles.input}
                  name={`name_${locale}`}
                  defaultValue={translation?.name ?? ""}
                  required
                />
              </label>
              <label className={`${styles.field} ${ops.full}`}>
                <span>Accroche</span>
                <textarea
                  className={styles.textarea}
                  name={`synopsis_${locale}`}
                  defaultValue={translation?.synopsis ?? ""}
                />
              </label>
              <label className={`${styles.field} ${ops.full}`}>
                <span>Description</span>
                <textarea
                  className={styles.textarea}
                  name={`description_${locale}`}
                  defaultValue={translation?.description ?? ""}
                />
              </label>
              <label className={`${styles.field} ${ops.full}`}>
                <span>Description SEO</span>
                <textarea
                  className={styles.textarea}
                  name={`seoDescription_${locale}`}
                  defaultValue={translation?.seoDescription ?? ""}
                />
              </label>
              <label className={styles.field}>
                <span>À quoi s’attendre · une ligne par élément</span>
                <textarea
                  className={styles.textarea}
                  name={`expectations_${locale}`}
                  defaultValue={translation?.expectations.join("\n") ?? ""}
                />
              </label>
              <label className={styles.field}>
                <span>Conseils d’adéquation · une ligne par élément</span>
                <textarea
                  className={styles.textarea}
                  name={`suitabilityNotes_${locale}`}
                  defaultValue={translation?.suitabilityNotes.join("\n") ?? ""}
                />
              </label>
            </div>
          </fieldset>
        );
      })}
      {canWrite ? (
        <div className={ops.buttonRow}>
          <button className={`${styles.button} ${styles.primary}`} type="submit" disabled={pending}>
            {pending ? "Enregistrement…" : "Enregistrer le contenu"}
          </button>
        </div>
      ) : (
        <p className={styles.help}>Vous disposez d’un accès en lecture seule.</p>
      )}
    </form>
  );
}

function MediaCard({
  media,
  canWrite,
  onAction,
}: {
  media: StaffMedia;
  canWrite: boolean;
  onAction: (action: MediaAction) => void;
}) {
  return (
    <article className={ops.mediaCard}>
      <div className={ops.mediaPreview}>
        {media.kind === "VIDEO" ? (
          <video
            src={media.url}
            poster={media.posterUrl ?? undefined}
            controls
            muted
            preload="metadata"
            aria-label={media.alt.fr || "Aperçu vidéo de la salle"}
          />
        ) : (
          <Image
            src={media.url}
            alt={media.alt.fr || ""}
            width={media.width ?? 900}
            height={media.height ?? 506}
            unoptimized
          />
        )}
      </div>
      <div className={ops.mediaBody}>
        <div className={ops.rowBetween}>
          <ModuleBadge
            label={media.isHero ? "Visuel principal" : media.kind === "VIDEO" ? "Vidéo" : "Image"}
            tone={media.isHero ? "success" : "neutral"}
          />
          <span className={ops.subtle}>Ordre {media.sortOrder}</span>
        </div>
        <p className={ops.mediaUrl}>{media.url}</p>
        <p className={styles.help}>
          {media.managed ? "Stockage géré" : "Ressource externe"} ·{" "}
          {media.alt.fr || "Texte alternatif absent"}
        </p>
        {canWrite ? (
          <div className={ops.mediaActions}>
            <button
              className={styles.button}
              type="button"
              onClick={() => onAction({ kind: "edit", media })}
            >
              <Pencil aria-hidden="true" />
              Modifier
            </button>
            <button
              className={`${styles.button} ${styles.danger}`}
              type="button"
              onClick={() => onAction({ kind: "delete", media })}
            >
              <Trash2 aria-hidden="true" />
              Retirer
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function NewMediaFields() {
  return (
    <div className={ops.formGrid}>
      <label className={`${styles.field} ${ops.full}`}>
        <span>Fichier image ou vidéo · 25 Mo maximum</span>
        <input
          className={styles.input}
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
        />
      </label>
      <p className={`${styles.help} ${ops.full}`}>Ou référencez un média déjà stocké&nbsp;:</p>
      <label className={styles.field}>
        <span>Type</span>
        <select className={styles.select} name="kind" defaultValue="IMAGE">
          <option value="IMAGE">Image</option>
          <option value="VIDEO">Vidéo</option>
        </select>
      </label>
      <label className={styles.field}>
        <span>URL du fichier</span>
        <input
          className={styles.input}
          name="url"
          type="text"
          placeholder="/media/… ou https://…"
        />
      </label>
      <label className={`${styles.field} ${ops.full}`}>
        <span>URL de l’affiche vidéo (facultatif)</span>
        <input
          className={styles.input}
          name="posterUrl"
          type="text"
          placeholder="/media/affiche.webp ou https://…"
        />
      </label>
      <label className={styles.field}>
        <span>Texte alternatif FR</span>
        <input className={styles.input} name="alt_fr" required />
      </label>
      <label className={styles.field}>
        <span>Alternative EN</span>
        <input className={styles.input} name="alt_en" required />
      </label>
      <label className={styles.field}>
        <span>Alternative AR</span>
        <input className={styles.input} name="alt_ar" dir="rtl" required />
      </label>
      <label className={styles.field}>
        <span>
          <input name="isHero" type="checkbox" /> Utiliser comme visuel principal
        </span>
      </label>
    </div>
  );
}

function EditMediaFields({ media }: { media: StaffMedia }) {
  return (
    <div className={ops.formGrid}>
      <label className={styles.field}>
        <span>Ordre</span>
        <input
          className={styles.input}
          name="sortOrder"
          type="number"
          step="1"
          defaultValue={media.sortOrder}
          required
        />
      </label>
      <label className={styles.field}>
        <span>
          <input name="isHero" type="checkbox" defaultChecked={media.isHero} /> Visuel principal
        </span>
      </label>
      <label className={styles.field}>
        <span>Texte alternatif FR</span>
        <input className={styles.input} name="alt_fr" defaultValue={media.alt.fr} required />
      </label>
      <label className={styles.field}>
        <span>Alternative EN</span>
        <input className={styles.input} name="alt_en" defaultValue={media.alt.en} required />
      </label>
      <label className={styles.field}>
        <span>Alternative AR</span>
        <input
          className={styles.input}
          name="alt_ar"
          dir="rtl"
          defaultValue={media.alt.ar}
          required
        />
      </label>
    </div>
  );
}
