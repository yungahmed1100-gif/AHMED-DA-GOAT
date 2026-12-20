import { ArrowUpRight } from 'lucide-react';
import { CERTIFICATE_SIZE, profile, type Certificate } from '../../config/profile.config';
import { Reveal } from '../Reveal';
import { Chapter } from './Chapter';

function CertificateCard({ certificate: { id, title, issuer, issued, note, verifyUrl }, index }: { certificate: Certificate; index: number }) {
  return (
    <Reveal as="li" index={index} className="certificate max-sm:w-[78%] max-sm:shrink-0 max-sm:snap-start">
      <img src={`/profile/${id}.webp`} {...CERTIFICATE_SIZE} loading="lazy" alt={`${issuer} certificate for ${title}`} className="lift h-auto w-full rounded-lg shadow-plate" />
      <h4 className="mt-6 font-label text-3xl leading-none">{title}</h4>
      <p className="mt-1 text-note">{issuer}, issued {issued}</p>
      {note && <p className="text-note">{note}</p>}
      {verifyUrl && (
        <a href={verifyUrl} target="_blank" rel="noreferrer" className="link mt-1 text-berry">
          Verify <span className="sr-only">{title}, opens in a new tab</span>
          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </a>
      )}
    </Reveal>
  );
}

export function Certificates() {
  return (
    <Chapter id="certificates" title="Certificates">
      <ul className="swipe-row gap-x-5 sm:grid sm:grid-cols-2 sm:gap-x-10 sm:gap-y-14 xl:grid-cols-3">
        {profile.certificates.map((certificate, index) => (
          <CertificateCard key={certificate.id} certificate={certificate} index={index} />
        ))}
      </ul>
    </Chapter>
  );
}
