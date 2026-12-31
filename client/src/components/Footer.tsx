import { Emblem } from './Emblem';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-line px-6 py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 text-center sm:flex-row sm:text-left">
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <Emblem className="w-16" />
          <p className="text-soft">
            <strong className="block font-semibold text-ink">Sahaj Spirit</strong>
            Soulful Alliance of Happiness and Joy
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 font-medium text-cyan-deep">
          <a className="inline-flex min-h-11 items-center hover:underline" href="https://www.sahajspirit.com/">sahajspirit.com</a>
          <a className="inline-flex min-h-11 items-center hover:underline" href="https://www.instagram.com/sahajspirit/">@sahajspirit</a>
        </div>
      </div>
    </footer>
  );
}
