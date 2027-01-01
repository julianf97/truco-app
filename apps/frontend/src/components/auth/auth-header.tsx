import trucoLogo from '../../assets/auth/logos/truco-logo.png';

export default function AuthHeader({ subtitle = 'Ingresá para jugar' }: { subtitle?: string }) {
  return (
    <header className="relative text-center">
      <img
        className="absolute left-1/2 w-32 -translate-x-1/2 -top-[82px] md:w-40 md:-top-[96px] lg:w-44 lg:-top-[98px]"
        src={trucoLogo}
        alt="Cartas de la baraja española"
      />
      <h1 className="text-[32px] leading-none font-bold tracking-[-0.025em] text-[#032C23] [font-family:'Libre_Baskerville',Georgia,serif] md:text-[40px] lg:text-[48px]">
        Truco Online
      </h1>
      <div
        className="mx-auto mt-0.5 flex max-w-[238px] items-center gap-2.5 text-[#BF9450]"
        aria-hidden="true"
      >
        <span className="h-px flex-1 bg-linear-to-r from-transparent to-[#BF9450]" />
        <span className="text-sm leading-none">&#9824;</span>
        <span className="h-px flex-1 bg-linear-to-l from-transparent to-[#BF9450]" />
      </div>
      <p className="mt-0.5 text-base font-normal text-[#33332F] [font-family:'Libre_Baskerville',Georgia,serif] md:text-lg lg:text-xl">
        {subtitle}
      </p>
    </header>
  );
}
