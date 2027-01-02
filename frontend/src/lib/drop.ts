// What a row of drop-downs (`components/ui/drop-row`) is given (T197): data only. Which choice is
// chosen and each one's address are worked out where it is drawn, so neither is sent.

export type DropChoice = {
  /** The parameter's value; "" for the usual one, which the address leaves out. */
  value: string;
  label: string;
  /** How many the list would have. */
  count?: string;
  /** It would leave nothing: drawn, not pressed. */
  empty?: boolean;
};

export type Drop = {
  /** Unique in its page; the parameter's name does. */
  key: string;
  /** The filter's name, over its button. */
  label: string;
  choices: readonly DropChoice[];
  /** A filter's list starts with "הכול", which the button reads with nothing chosen. An order has
   * no such choice. */
  filter?: true;
};
