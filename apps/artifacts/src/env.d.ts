declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import('./index.ts')
  }
  interface Env {
    ARTIFACTS: R2Bucket
    ARTIFACTS_SIGNING_SECRET: string
    /** Previews answer at `<branch slug>--<project><PREVIEW_HOST_SUFFIX>`. */
    PREVIEW_HOST_SUFFIX: string
  }
}
type Env = Cloudflare.Env
