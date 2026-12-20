import { MONOGRAM, WORDMARK } from './logoPaths';

interface LogoProps {
  className: string;
  /** What it says aloud. Leave out where the name is already given beside it. */
  label?: string;
}

/** Both logos take the text colour around them. */
function Logo({ shape, className, label }: LogoProps & { shape: typeof MONOGRAM | typeof WORDMARK }) {
  const voice = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);
  return (
    <svg viewBox={shape.viewBox} fill="currentColor" className={className} {...voice}>
      <path fillRule="evenodd" d={shape.d} />
    </svg>
  );
}

export const Monogram = (props: LogoProps) => <Logo shape={MONOGRAM} {...props} />;
export const Wordmark = (props: LogoProps) => <Logo shape={WORDMARK} {...props} />;
