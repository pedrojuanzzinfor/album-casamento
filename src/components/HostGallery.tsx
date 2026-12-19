import { useEffect, useState } from "react";
import { errorMessage } from "../lib/errors";
import { downloadPhotosAsZip, downloadSinglePhoto } from "../lib/exportZip";
import { approvePhotos, removePhotos, type Photo } from "../lib/photos";
import { Lightbox } from "./Lightbox";
import { PhotoImg } from "./PhotoImg";

type Props = {
  photos: Photo[];
  /** `pending` mostra "Aprovar"; `published` só baixar e apagar. */
  mode: "published" | "pending";
  emptyText: string;
  /** Recarrega as listas depois de aprovar ou apagar. */
  onChanged: () => Promise<void>;
  onError: (message: string | null) => void;
};

export function HostGallery({
  photos,
  mode,
  emptyText,
  onChanged,
  onError,
}: Props) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const pending = mode === "pending";

  // Lista esvaziou (ex.: apagou tudo): fecha o visualizador para não reabrir sozinho depois.
  useEffect(() => {
    if (photos.length === 0) setViewerIndex(null);
  }, [photos.length]);

  // Deriva da lista atual: ids que já não existem (apagados) deixam de contar.
  const selectedPhotos = photos.filter((photo) => selected.has(photo.id));
  const count = selectedPhotos.length;
  const allSelected = photos.length > 0 && count === photos.length;

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setStatus(null);
    onError(null);
    try {
      await task();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function downloadSelected() {
    void run(async () => {
      const [only] = selectedPhotos;
      if (count === 1 && only) {
        await downloadSinglePhoto(only);
        return;
      }
      // Ordem cronológica dentro do arquivo (a lista da tela vai da mais nova para a mais antiga).
      await downloadPhotosAsZip(
        [...selectedPhotos].reverse(),
        "fotos-selecionadas.zip",
        (done, total) => setStatus(`Baixando ${done} de ${total}…`),
      );
      setStatus(null);
    });
  }

  function deleteSelected() {
    const question =
      count === 1
        ? "Apagar esta foto para sempre?"
        : `Apagar ${count} fotos para sempre? Isso não pode ser desfeito.`;
    if (!window.confirm(question)) return;
    void run(async () => {
      await removePhotos(selectedPhotos);
      setSelected(new Set());
      await onChanged();
    });
  }

  function approveSelected() {
    void run(async () => {
      await approvePhotos(selectedPhotos.map((photo) => photo.id));
      setSelected(new Set());
      await onChanged();
    });
  }

  function renderViewerActions(photo: Photo) {
    const isSelected = selected.has(photo.id);
    return (
      <>
        <button
          type="button"
          className={isSelected ? "btn btn-primary" : "btn btn-light"}
          aria-pressed={isSelected}
          disabled={busy}
          onClick={() => toggle(photo.id)}
        >
          {isSelected
            ? `✓ Selecionada${count > 1 ? ` (${count})` : ""}`
            : "Selecionar"}
        </button>
        <button
          type="button"
          className="btn btn-light"
          disabled={busy}
          onClick={() => {
            void run(() => downloadSinglePhoto(photo));
          }}
        >
          Baixar
        </button>
        {pending ? (
          <button
            type="button"
            className="btn btn-light"
            disabled={busy}
            onClick={() => {
              void run(async () => {
                await approvePhotos([photo.id]);
                await onChanged();
              });
            }}
          >
            Aprovar
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-danger-solid"
          disabled={busy}
          onClick={() => {
            if (!window.confirm("Apagar esta foto para sempre?")) return;
            void run(async () => {
              await removePhotos([photo]);
              setSelected((current) => {
                const next = new Set(current);
                next.delete(photo.id);
                return next;
              });
              await onChanged();
            });
          }}
        >
          {pending ? "Recusar" : "Apagar"}
        </button>
      </>
    );
  }

  if (photos.length === 0) return <p className="muted">{emptyText}</p>;

  const selectionLabel =
    count === 0
      ? "Selecionar todas"
      : count === 1
        ? "1 selecionada"
        : `${count} selecionadas`;

  return (
    <>
      <div
        className="gallery-toolbar"
        role="toolbar"
        aria-label="Ações para as fotos selecionadas"
      >
        <label className="toolbar-select">
          <input
            type="checkbox"
            checked={allSelected}
            ref={(element) => {
              if (element) element.indeterminate = count > 0 && !allSelected;
            }}
            onChange={() =>
              setSelected(
                allSelected
                  ? new Set()
                  : new Set(photos.map((photo) => photo.id)),
              )
            }
            aria-label="Selecionar todas as fotos exibidas"
          />
          <span>{selectionLabel}</span>
        </label>

        <div className="toolbar-actions">
          {pending ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || count === 0}
              onClick={approveSelected}
            >
              Aprovar
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy || count === 0}
            onClick={downloadSelected}
          >
            Baixar
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy || count === 0}
            onClick={deleteSelected}
          >
            {pending ? "Recusar" : "Apagar"}
          </button>
          {count > 0 ? (
            <button
              type="button"
              className="link-button"
              disabled={busy}
              onClick={() => setSelected(new Set())}
            >
              Limpar
            </button>
          ) : null}
        </div>

        {status ? <p className="toolbar-status muted">{status}</p> : null}
      </div>

      <ul className="photo-grid host-grid">
        {photos.map((photo, index) => {
          const isSelected = selected.has(photo.id);
          return (
            <li
              key={photo.id}
              className={`host-tile${isSelected ? " is-selected" : ""}`}
            >
              <button
                type="button"
                className="photo-tile"
                aria-label={
                  photo.submitted_by
                    ? `Ver foto de ${photo.submitted_by}`
                    : "Ver foto"
                }
                onClick={() => setViewerIndex(index)}
              >
                <PhotoImg photo={photo} loading="lazy" />
                {photo.submitted_by ? (
                  <span className="photo-tile-name">{photo.submitted_by}</span>
                ) : null}
              </button>
              <input
                type="checkbox"
                className="host-tile-check"
                checked={isSelected}
                aria-label={
                  photo.submitted_by
                    ? `Selecionar foto de ${photo.submitted_by}`
                    : "Selecionar foto"
                }
                onChange={() => toggle(photo.id)}
              />
            </li>
          );
        })}
      </ul>

      {viewerIndex !== null ? (
        <Lightbox
          photos={photos}
          index={Math.min(viewerIndex, photos.length - 1)}
          onClose={() => setViewerIndex(null)}
          onIndexChange={setViewerIndex}
          renderActions={renderViewerActions}
        />
      ) : null}
    </>
  );
}
