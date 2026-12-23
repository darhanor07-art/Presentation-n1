// esbuild loader: --loader:.woff2=dataurl
declare module '*.woff2' { const url: string; export default url; }
