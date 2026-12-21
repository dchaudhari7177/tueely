// Address with a directions link, phone and email, each only if the site has it. From getSiteData's contact.
import type { ContactView } from "../core/index.js";

export interface ContactDetailsProps {
  readonly contact: ContactView;
  readonly className?: string;
}

export function ContactDetails({ contact, className }: ContactDetailsProps) {
  const { address, phone, email } = contact;
  const link = "text-primary underline-offset-4 hover:underline";
  return (
    <address className={`text-sm not-italic ${className ?? ""}`}>
      <dl className="grid gap-3">
        {address ? (
          <div>
            <dt className="font-medium text-foreground">{address.label}</dt>
            <dd className="mt-0.5">
              <span className="block">{address.text}</span>
              <a href={address.mapUrl} target="_blank" rel="noopener noreferrer" className={link}>
                {address.directions}
              </a>
            </dd>
          </div>
        ) : null}
        {phone ? (
          <div>
            <dt className="font-medium text-foreground">{phone.label}</dt>
            <dd className="mt-0.5">
              <a href={phone.href} className={link}>
                {phone.text}
              </a>
            </dd>
          </div>
        ) : null}
        {email ? (
          <div>
            <dt className="font-medium text-foreground">{email.label}</dt>
            <dd className="mt-0.5">
              <a href={email.href} className={link}>
                {email.text}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
    </address>
  );
}
