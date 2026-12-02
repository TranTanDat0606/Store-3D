import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

/**
 * Hero rebuilt from the Figma `home` frame (`1:2`, banner 1440×~380):
 * rounded dark banner, RUBY wordmark, "3D MODEL STORE" rule, the two-line
 * headline and the outlined red pill CTA. The mecha artwork is the asset
 * cropped from the same frame (`/assets/home/hero-mecha.png`) and is faded
 * into the dark plate with a left-edge mask.
 */
export function HeroSection() {
  return (
    <section className="pt-4 pb-8 lg:pt-5 lg:pb-7">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="relative isolate overflow-hidden rounded-xl bg-[#0A0A0C] sm:rounded-2xl">
        {/* Mecha artwork — right side, faded into the dark plate */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-[78%] sm:w-[58%] lg:w-[48%]"
          style={{
            backgroundImage: 'url(/assets/home/hero-mecha.png)',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right center',
            backgroundSize: 'contain',
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 34%)',
            maskImage: 'linear-gradient(to right, transparent 0%, black 34%)',
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#0A0A0C]/45 sm:hidden" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0A0A0C] via-[#0A0A0C]/85 to-transparent"
        />

        <div className="relative z-10 flex min-h-[300px] flex-col justify-center px-6 py-9 sm:min-h-[320px] sm:px-10 lg:min-h-[310px] lg:px-14">
          <img
            src="/assets/brand/ruby-logo.png"
            alt="3D RUBY"
            className="h-auto w-[clamp(210px,40%,500px)] object-contain drop-shadow-[0_6px_24px_rgba(200,16,46,0.35)]"
          />

          <div className="mt-4 flex w-[clamp(210px,40%,500px)] items-center gap-3">
            <span className="h-px flex-1 bg-white/25" aria-hidden="true" />
            <span className="text-[9px] font-medium tracking-[0.42em] text-white/70 uppercase sm:text-[10px]">
              3D Model Store
            </span>
            <span className="h-px flex-1 bg-white/25" aria-hidden="true" />
          </div>

          <h1 className="mt-5 text-2xl leading-[1.15] font-black tracking-tight text-white uppercase italic sm:text-4xl lg:text-[40px]">
            Thế giới mô hình 3D
            <br />
            <span className="text-primary">Trong tầm tay bạn</span>
          </h1>

          <div className="mt-6">
            <Link
              to="/san-pham"
              className="group inline-flex items-center gap-3 rounded-full border border-primary/80 bg-black/30 py-1.5 pr-1.5 pl-6 text-sm font-semibold text-white transition-colors hover:bg-primary/15"
            >
              Khám phá ngay
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-white transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="size-4" />
              </span>
            </Link>
          </div>
        </div>
        </div>
      </div>
    </section>
  )
}
