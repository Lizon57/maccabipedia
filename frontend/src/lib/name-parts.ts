/**
 * A team name in pieces to join with `<wbr />`: split after each "/", the only break a long
 * name such as "הפועל המעפיל/מנשה/עמק" has besides its spaces. `parts.join("")` is the name.
 */
export function nameParts(name: string): string[] {
  return name.split(/(?<=\/)/);
}
