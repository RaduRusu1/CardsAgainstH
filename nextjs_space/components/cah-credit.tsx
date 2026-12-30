const link = 'rounded underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** The card licence requires this credit wherever the CAH cards are used. */
export function CahCredit() {
  return (
    <p className="max-w-3xl text-sm text-muted-foreground">
      CAH card text is from{' '}
      <a className={link} href="https://www.cardsagainsthumanity.com" target="_blank" rel="noreferrer">Cards Against Humanity</a>, as collected by{' '}
      <a className={link} href="https://github.com/ajanata/PretendYoureXyzzy/blob/10525012c69c76d902148828ff946545563faf80/cah_cards.sql" target="_blank" rel="noreferrer">Pretend You&apos;re Xyzzy</a>, used under{' '}
      <a className={link} href="https://creativecommons.org/licenses/by-nc-sa/3.0/" target="_blank" rel="license noreferrer">CC BY-NC-SA 3.0</a>{' '}
      for non-commercial play. Formatting was adapted; the wording was not. This site is not affiliated with or endorsed by either project.
    </p>
  )
}
