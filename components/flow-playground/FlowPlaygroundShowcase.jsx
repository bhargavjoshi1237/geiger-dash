import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PlaygroundFrame from "@/components/playground-frame";

export default function FlowPlaygroundShowcase({ backgroundImage, ctaHref, ctaLabel = "Checkout Flow" }) {
  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-[#212121] bg-background bg-cover bg-center bg-no-repeat px-4 py-4 sm:px-6 md:p-8 xl:p-10"
      style={backgroundImage ? { backgroundImage: `url('${backgroundImage}')` } : undefined}
    >
      <div className="absolute inset-0 bg-[#080808]/75" />
      <div className="relative z-10 flex flex-col items-center gap-12 lg:flex-row lg:gap-16">

        <div className="w-full flex-1 lg:w-[70%]">
          <p className="mb-3 text-xs font-medium tracking-wide text-[#9a9a9a] uppercase">Example project · sample data</p>
          <div className="relative overflow-hidden rounded-2xl border border-[#313131] bg-surface-card p-1.5 shadow-2xl">
            {/* Desktop layout scaled to fit on large screens, the app's own mobile layout below; the hidden one never loads. */}
            <div className="overflow-hidden rounded-xl border border-[#313131] bg-background">
              <PlaygroundFrame src="/flow/playground" title="Geiger Flow playground" viewport={{ width: 1120, height: 900 }} className="hidden lg:block" />
              <PlaygroundFrame src="/flow/playground" title="Geiger Flow playground, compact" className="h-[520px]! sm:h-[560px]! lg:hidden" />
            </div>
          </div>
        </div>

        <div className="flex w-full flex-col items-start justify-center space-y-6 lg:w-[30%]">
          <div className="space-y-4">
            <h3 className="text-2xl leading-snug font-semibold text-[#f5f5f5] sm:text-3xl">
              Flow is where the work moves
            </h3>
            <p className="text-base text-[#bcbcbc] sm:text-lg">
              Issues, tasks, goals and milestones for one project, in one place. See what shipped this
              week and what is stuck. Open any tab on this one and try it.
            </p>
          </div>

          <Link
            href={ctaHref}
            className="inline-flex items-center gap-2 font-medium text-[#ee6b3b] transition-colors hover:text-[#ff8052]"
          >
            {ctaLabel}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

      </div>
    </section>
  );
}
