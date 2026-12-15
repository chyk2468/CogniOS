import { useEffect, useState } from "react";
import {
  getSettings,
  getVoiceStatus,
  setCompactionSettings,
  setDefaultModel,
  setPdfSettings,
  setVisionModel,
  type ModelSettings,
  type VoiceStatus,
} from "../../api";
import { ModelChecklist } from "../ModelChecklist";
import { ProviderCards, ProviderForm, useProviderSetup } from "../../providers/ProviderSetup";
import { Icon } from "../Icon";

const SEC_H = "text-[11px] uppercase tracking-[0.05em] text-faint font-semibold";
const CARD = "rounded-md border border-border bg-panel p-4 mb-4 shadow-sm";
const LABEL = "w-32 text-[13px] font-medium text-fg shrink-0";
const SELECT = "flex-1 px-3 py-1.5 rounded-md border border-border bg-bg text-[13px] text-fg outline-none focus:border-accent font-mono";

export function ModelsTab() {
  const [settings, setSettings] = useState<ModelSettings | null>(null);
  const refreshSettings = () => getSettings().then(setSettings).catch(() => setSettings(null));
  const ps = useProviderSetup({ onSaved: refreshSettings });

  useEffect(() => {
    refreshSettings();
  }, []);

  if (!settings) return <div className="text-[13px] text-muted">Loading models…</div>;

  const info = ps.info;
  const knownNames = ps.providers.map((p) => p.name);
  const availableModels = settings.models || [];
  const modelLabels = settings.model_labels || {};

  const handleDefaultModelChange = async (m: string) => {
    await setDefaultModel(m);
    refreshSettings();
  };

  // If configuring a specific provider (e.g. OpenAI, Anthropic)
  if (ps.sel !== null) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => ps.backToGallery()}
          className="flex items-center gap-1.5 text-[12.5px] text-accent hover:underline mb-2 font-medium"
        >
          ← Back to model settings
        </button>

        <ProviderForm
          ps={ps}
          tp="set"
          footer={
            ps.credentialed ? (
              <button
                className="text-[12.5px] text-danger hover:underline underline-offset-2"
                data-testid="set-remove-key"
                onClick={() => {
                  if (window.confirm(`Remove the ${info?.title} key from this computer?`)) ps.removeKey();
                }}
              >
                Remove key…
              </button>
            ) : null
          }
        />

        {info?.configured && (
          <div className="mt-4">
            <div className={SEC_H + " mb-1.5"}>Available Models</div>
            <p className="text-[12px] text-muted mb-2.5 leading-relaxed">
              Ticked models show up in the composer's model picker.
            </p>
            <ModelChecklist
              provider={ps.sel}
              knownProviders={knownNames}
              suggested={info?.suggested_models || []}
              curated={settings.models}
              defaultModel={settings.model}
              labels={settings.model_labels}
              onChanged={(next) => setSettings((s) => (s ? { ...s, models: next.models, model: next.model } : s))}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <h2 className="text-[14px] font-semibold text-fg flex items-center gap-2 mb-1">
          <Icon name="chat" size={15} className="text-accent" />
          Default Chat Model
        </h2>
        <div className="text-[12px] text-muted mb-3 leading-relaxed">
          The primary AI model used when creating a new chat session.
        </div>
        <div className="flex items-center gap-3">
          <label className={LABEL}>Primary Model</label>
          <select
            className={SELECT}
            value={settings.model}
            onChange={(e) => handleDefaultModelChange(e.target.value)}
          >
            {availableModels.map((m) => (
              <option key={m} value={m}>
                {modelLabels[m] || m}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ContextCompactionCard settings={settings} models={availableModels} labels={modelLabels} />
      <VisionModelCard settings={settings} models={availableModels} labels={modelLabels} />
      <TokenSavingsCard settings={settings} />

      <SpeechModelCard />

      <div className={CARD}>
        <div className={SEC_H + " mb-2.5"}>Providers &amp; API Keys</div>
        <div className="text-[12px] text-muted mb-3 leading-relaxed">
          Click any provider to set up API keys or manage active models.
        </div>
        <ProviderCards ps={ps} tp="set" gridClass="grid grid-cols-2 xl:grid-cols-3 gap-2.5" lastUsed />
      </div>
    </div>
  );
}

interface CardProps {
  settings: ModelSettings;
  models: string[];
  labels: Record<string, string>;
}

const NUMBER =
  "w-28 px-2 py-1.5 rounded-md border border-border bg-bg text-[13px] text-fg outline-none focus:border-accent";
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(Math.round(n), max));

function ModelOptions({ models, labels }: { models: string[]; labels: Record<string, string> }) {
  return (
    <>
      {models.map((m) => (
        <option key={m} value={m}>
          {labels[m] || m}
        </option>
      ))}
    </>
  );
}

/** A number box that lets you type freely and saves each value that is in range. */
function NumberSetting({
  label,
  unit,
  testId,
  value,
  min,
  max,
  onSave,
}: {
  label: string;
  unit: string;
  testId: string;
  value: number;
  min: number;
  max: number;
  onSave: (n: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const change = (text: string) => {
    setDraft(text);
    const n = Number(text);
    if (text && n >= min && n <= max) onSave(Math.round(n));
  };
  return (
    <div className="flex items-center gap-3">
      <label className={LABEL} htmlFor={testId}>{label}</label>
      <input
        id={testId}
        data-testid={testId}
        type="number"
        min={min}
        max={max}
        className={NUMBER}
        value={draft}
        onChange={(e) => change(e.target.value)}
        onBlur={() => {
          const n = draft ? clamp(Number(draft) || min, min, max) : value;
          if (String(n) !== draft) change(String(n));
        }}
      />
      <span className="text-[12px] text-muted">{unit}</span>
    </div>
  );
}

function ContextCompactionCard({ settings, models, labels }: CardProps) {
  const [model, setModel] = useState(settings.compaction_model ?? "");
  return (
    <div className={CARD} data-testid="compaction-card">
      <h2 className="text-[14px] font-semibold text-fg flex items-center gap-2 mb-1">
        <Icon name="sliders" size={15} className="text-accent" />
        Context compaction
      </h2>
      <div className="text-[12px] text-muted mb-3 leading-relaxed">
        Long conversations are summarized before they outgrow the model. The utility model writes
        those summaries and new chat titles; a small or local one saves tokens.
      </div>
      <div className="space-y-2.5">
        <div className="flex items-center gap-3">
          <label className={LABEL} htmlFor="compaction-model">Utility model</label>
          <select
            id="compaction-model"
            data-testid="compaction-model"
            className={SELECT}
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              void setCompactionSettings({ compaction_model: e.target.value });
            }}
          >
            <option value="">Same as the chat model</option>
            <ModelOptions models={models} labels={labels} />
          </select>
        </div>
        <NumberSetting
          label="Compact at"
          unit="% of the context window"
          testId="compaction-threshold"
          value={Math.round((settings.compaction_threshold_pct ?? 0.8) * 100)}
          min={10}
          max={95}
          onSave={(n) => void setCompactionSettings({ compaction_threshold_pct: n / 100 })}
        />
        <NumberSetting
          label="Never exceed"
          unit="tokens"
          testId="compaction-cap"
          value={settings.compaction_cap_tokens ?? 250_000}
          min={10_000}
          max={2_000_000}
          onSave={(n) => void setCompactionSettings({ compaction_cap_tokens: n })}
        />
      </div>
    </div>
  );
}

function VisionModelCard({ settings, models, labels }: CardProps) {
  const [model, setModel] = useState(settings.vision_model ?? "");
  return (
    <div className={CARD} data-testid="vision-card">
      <h2 className="text-[14px] font-semibold text-fg flex items-center gap-2 mb-1">
        <Icon name="sparkle" size={15} className="text-accent" />
        Vision model
      </h2>
      <div className="text-[12px] text-muted mb-3 leading-relaxed">
        When the chat model can&rsquo;t see images, this model describes them for it. Pick one that
        accepts images; they are sent to its provider.
      </div>
      <div className="flex items-center gap-3">
        <label className={LABEL} htmlFor="vision-model">Vision model</label>
        <select
          id="vision-model"
          data-testid="vision-model"
          className={SELECT}
          value={model}
          onChange={(e) => {
            setModel(e.target.value);
            void setVisionModel(e.target.value);
          }}
        >
          <option value="">Off (only the chat model reads images)</option>
          <ModelOptions models={models} labels={labels} />
        </select>
      </div>
    </div>
  );
}

const PDF_MODES = [
  { value: "text", label: "Extract text" },
  { value: "images", label: "Send page images" },
] as const;

function TokenSavingsCard({ settings }: { settings: ModelSettings }) {
  const [mode, setMode] = useState(settings.pdf_fallback ?? "text");
  return (
    <div className={CARD} data-testid="token-savings-card">
      <h2 className="text-[14px] font-semibold text-fg flex items-center gap-2 mb-1">
        <Icon name="file" size={15} className="text-accent" />
        Token savings
      </h2>
      <div className="text-[12px] text-muted mb-3 leading-relaxed">
        How PDFs reach a model that can&rsquo;t read them directly, and the largest PDF you can attach.
      </div>
      <div className="space-y-2.5">
        <div className="seg" data-testid="pdf-fallback" role="group" aria-label="PDF handling">
          {PDF_MODES.map((m) => (
            <button
              key={m.value}
              className={mode === m.value ? "active" : ""}
              aria-pressed={mode === m.value}
              onClick={() => {
                setMode(m.value);
                void setPdfSettings({ pdf_fallback: m.value });
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
        <NumberSetting
          label="Page limit"
          unit="pages"
          testId="pdf-max-pages"
          value={settings.pdf_max_pages ?? 20}
          min={1}
          max={100}
          onSave={(n) => void setPdfSettings({ pdf_max_pages: n })}
        />
        <NumberSetting
          label="Size limit"
          unit="MB"
          testId="pdf-max-mb"
          value={settings.pdf_max_mb ?? 10}
          min={1}
          max={10}
          onSave={(n) => void setPdfSettings({ pdf_max_mb: n })}
        />
      </div>
    </div>
  );
}

function SpeechModelCard() {
  const [status, setStatus] = useState<VoiceStatus | null | "error">(null);
  useEffect(() => {
    getVoiceStatus()
      .then(setStatus)
      .catch(() => setStatus("error"));
  }, []);
  const known = status !== null && status !== "error";
  return (
    <div className={CARD}>
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-[14px] font-semibold text-fg flex items-center gap-2">
          <Icon name="mic" size={15} className="text-accent" />
          Speech-to-text model
        </h2>
        <span className="text-[12px] text-muted" data-testid="speech-model-state">
          {status === null
            ? "Checking…"
            : status === "error"
              ? "Status unavailable"
              : status.model_installed
                ? "Installed"
                : "Not downloaded"}
        </span>
      </div>
      <div className="text-[12px] text-muted leading-relaxed">
        {known ? `${status.model_name} runs on this computer.` : "Dictation runs on this computer."} Test
        it under Voice input.
      </div>
    </div>
  );
}
