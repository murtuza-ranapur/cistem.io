/** An .svg file imported `with { type: 'text' }` is its source, as a string. */
declare module '*.svg' {
  const source: string;
  export default source;
}
