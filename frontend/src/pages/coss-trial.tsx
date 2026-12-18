// Trial page for the coss ui button, beside the app's own shadcn button, in the app's colours.

import Head from "next/head";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button as CossButton } from "@/components/coss/button";
import { Button as AppButton } from "@/components/ui/button";
import { useThemeStore } from "@/development-dataworkbench/state/theme-store";

const VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"] as const;
const SIZES = ["xs", "sm", "default", "lg"] as const;

function Row({ title, app, coss }: { title: string; app: ReactNode; coss: ReactNode }) {
  return (
    <section className="grid gap-4 border-t py-6 md:grid-cols-[10rem_1fr_1fr]">
      <h2 className="text-sm font-medium">{title}</h2>
      <div className="flex flex-wrap items-center gap-3" data-set="app">{app}</div>
      <div className="flex flex-wrap items-center gap-3" data-set="coss">{coss}</div>
    </section>
  );
}

export default function CossTrialPage() {
  const dark = useThemeStore((state) => state.mode === "dark");
  const setMode = useThemeStore((state) => state.setMode);
  const [saving, setSaving] = useState(false);
  const [saves, setSaves] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function save() {
    setSaving(true);
    timer.current = setTimeout(() => {
      setSaving(false);
      setSaves((count) => count + 1);
    }, 1500);
  }

  return (
    <>
      <Head>
        <title>coss button trial</title>
      </Head>
        <main className="min-h-screen bg-background p-6 text-foreground">
          <div className="mx-auto max-w-6xl">
            <header className="flex flex-wrap items-center justify-between gap-4 pb-6">
              <h1 className="text-xl font-semibold">Button trial: yours and coss ui</h1>
              <AppButton variant="outline" size="sm" aria-pressed={dark} onClick={() => setMode(dark ? "light" : "dark")}>
                Dark
              </AppButton>
            </header>
            <div aria-hidden className="hidden gap-4 pb-3 text-sm text-muted-foreground md:grid md:grid-cols-[10rem_1fr_1fr]">
              <span />
              <span>Yours (shadcn)</span>
              <span>coss ui</span>
            </div>
            <Row
              title="Styles"
              app={VARIANTS.map((v) => <AppButton key={v} variant={v}>{v}</AppButton>)}
              coss={[...VARIANTS, "destructive-outline" as const].map((v) => <CossButton key={v} variant={v}>{v}</CossButton>)}
            />
            <Row
              title="Sizes"
              app={SIZES.map((s) => <AppButton key={s} size={s}>{s}</AppButton>)}
              coss={[...SIZES, "xl" as const].map((s) => <CossButton key={s} size={s}>{s}</CossButton>)}
            />
            <Row
              title="With icons"
              app={<><AppButton><Plus />Add to report</AppButton><AppButton variant="outline" size="icon" aria-label="Add"><Plus /></AppButton></>}
              coss={<><CossButton><Plus />Add to report</CossButton><CossButton variant="outline" size="icon" aria-label="Add"><Plus /></CossButton></>}
            />
            <Row
              title="Pill shape"
              app={<AppButton>Add to report</AppButton>}
              coss={<><CossButton className="rounded-full before:rounded-full">Add to report</CossButton><CossButton variant="outline" className="rounded-full before:rounded-full">Preview</CossButton></>}
            />
            <Row
              title="Disabled"
              app={<AppButton disabled>Save</AppButton>}
              coss={<CossButton disabled>Save</CossButton>}
            />
            <Row
              title="Loading"
              app={<AppButton disabled={saving} onClick={save}>{saving ? "Saving" : "Save"}</AppButton>}
              coss={<><CossButton loading={saving} onClick={save}>Save</CossButton><span role="status" className="text-sm text-muted-foreground">Saved {saves} {saves === 1 ? "time" : "times"}</span></>}
            />
            <Row
              title="As a link"
              app={<AppButton asChild variant="outline"><Link href="/workspace">Workspace<ArrowRight /></Link></AppButton>}
              coss={<CossButton variant="outline" render={<Link href="/workspace" />}>Workspace<ArrowRight /></CossButton>}
            />
          </div>
        </main>
    </>
  );
}
