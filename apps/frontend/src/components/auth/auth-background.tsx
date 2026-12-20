import basto from '../../assets/auth/decorations/basto.png';
import copa from '../../assets/auth/decorations/copa.png';
import espada from '../../assets/auth/decorations/espada.png';
import oro from '../../assets/auth/decorations/oro.png';
import greenFelt from '../../assets/auth/backgrounds/green-felt.png';

const decorations = [
  {
    className:
      'left-5 top-6 -rotate-12 sm:left-10 sm:top-10 md:block md:w-[92px] lg:left-[8%] lg:top-[11%] lg:w-[138px] xl:w-[184px] 2xl:w-[230px]',
    source: copa,
  },
  {
    className:
      'right-4 top-5 rotate-12 sm:right-10 sm:top-10 md:block md:w-[90px] lg:right-[8%] lg:top-[10%] lg:w-[134px] xl:w-[179px] 2xl:w-[224px]',
    source: espada,
  },
  {
    className:
      'bottom-5 left-5 -rotate-8 sm:bottom-10 sm:left-10 md:block md:w-[70px] lg:bottom-[12%] lg:left-[9%] lg:w-[104px] xl:w-[139px] 2xl:w-[174px]',
    source: oro,
  },
  {
    className:
      'bottom-5 right-4 rotate-12 sm:bottom-10 sm:right-10 md:block md:w-[75px] lg:bottom-[11%] lg:right-[9%] lg:w-[113px] xl:w-[150px] 2xl:w-[188px]',
    source: basto,
  },
];

export default function AuthBackground() {
  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-background"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-center bg-cover"
        style={{ backgroundImage: `url(${greenFelt})` }}
        aria-hidden="true"
      />
      {decorations.map(({ className, source }) => (
        <img
          key={source}
          className={`pointer-events-none absolute z-0 hidden select-none object-contain opacity-[0.16] ${className}`}
          src={source}
          alt=""
          aria-hidden="true"
        />
      ))}
    </>
  );
}
