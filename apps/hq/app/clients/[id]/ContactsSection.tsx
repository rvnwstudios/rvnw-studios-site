import type { Contact } from "@/lib/contacts";
import { createContact, updateContact, setPrimaryContact } from "./contacts-actions";

const inputClass =
  "w-full rounded-[2px] border border-[#2A2A28] bg-[#0A0A0A] px-3 py-2 font-body text-sm text-paper placeholder:text-[#5A5A56] outline-none transition-colors focus:border-hero focus-visible:ring-2 focus-visible:ring-hero/40";

const labelClass =
  "mb-1 block font-display text-xs font-semibold tracking-[0.02em] text-paper";

const smallButtonClass =
  "rounded-full border border-[#2A2A28] px-4 py-1.5 font-mono text-xs tracking-[0.03em] text-paper transition-colors hover:border-hero";

export function ContactsSection({
  clientId,
  contacts,
}: {
  clientId: string;
  contacts: Contact[];
}) {
  const createForClient = createContact.bind(null, clientId);

  return (
    <section className="mt-16">
      <h2 className="mb-4 font-display text-lg font-semibold text-paper">
        Contacts
      </h2>

      <div className="mb-8 flex flex-col gap-4">
        {contacts.length === 0 && (
          <p className="font-body text-sm text-grid">No contacts yet.</p>
        )}
        {contacts.map((contact) => {
          const updateForContact = updateContact.bind(
            null,
            clientId,
            contact.id,
          );
          const setPrimaryForContact = setPrimaryContact.bind(
            null,
            clientId,
            contact.id,
          );

          return (
            <div
              key={contact.id}
              className="border border-[#2A2A28] bg-[#111110] p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                {contact.is_primary ? (
                  <span className="font-mono text-xs tracking-[0.1em] text-hero uppercase">
                    Primary
                  </span>
                ) : (
                  <form action={setPrimaryForContact}>
                    <button type="submit" className={smallButtonClass}>
                      Set primary
                    </button>
                  </form>
                )}
              </div>
              <form action={updateForContact} className="flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`name-${contact.id}`} className={labelClass}>
                      Name
                    </label>
                    <input
                      id={`name-${contact.id}`}
                      name="name"
                      type="text"
                      required
                      defaultValue={contact.name}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`role-${contact.id}`} className={labelClass}>
                      Role
                    </label>
                    <input
                      id={`role-${contact.id}`}
                      name="role"
                      type="text"
                      defaultValue={contact.role ?? ""}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`email-${contact.id}`} className={labelClass}>
                      Email
                    </label>
                    <input
                      id={`email-${contact.id}`}
                      name="email"
                      type="email"
                      defaultValue={contact.email ?? ""}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`phone-${contact.id}`} className={labelClass}>
                      Phone
                    </label>
                    <input
                      id={`phone-${contact.id}`}
                      name="phone"
                      type="text"
                      defaultValue={contact.phone ?? ""}
                      className={inputClass}
                    />
                  </div>
                </div>
                <button type="submit" className={`${smallButtonClass} self-start`}>
                  Save
                </button>
              </form>
            </div>
          );
        })}
      </div>

      <h3 className="mb-3 font-display text-sm font-semibold text-paper">
        Add contact
      </h3>
      <form action={createForClient} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="new-name" className={labelClass}>
              Name
            </label>
            <input id="new-name" name="name" type="text" required className={inputClass} />
          </div>
          <div>
            <label htmlFor="new-role" className={labelClass}>
              Role
            </label>
            <input id="new-role" name="role" type="text" className={inputClass} />
          </div>
          <div>
            <label htmlFor="new-email" className={labelClass}>
              Email
            </label>
            <input id="new-email" name="email" type="email" className={inputClass} />
          </div>
          <div>
            <label htmlFor="new-phone" className={labelClass}>
              Phone
            </label>
            <input id="new-phone" name="phone" type="text" className={inputClass} />
          </div>
        </div>
        <button type="submit" className={`${smallButtonClass} self-start`}>
          Add
        </button>
      </form>
    </section>
  );
}
