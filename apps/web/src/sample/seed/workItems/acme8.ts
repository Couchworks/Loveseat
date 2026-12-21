import type { Project } from '@loveseat/shared'
import type { Kit } from '../kit'
import { smallTrackSkips, triaged } from './common'

const install =
  'curl -fsSL https://dot.net/v1/dotnet-install.sh | bash -s -- --channel 11.0 --install-dir /usr/share/dotnet && ln -s /usr/share/dotnet/dotnet /usr/local/bin/dotnet'

const error = `The Project's image failed to build from .loveseat/Dockerfile: The command '/bin/sh -c ${install}' returned a non-zero code: 1`

const buildOutput = [
  'Build output:',
  'Step 1/7 : ARG LOVESEAT_WORKER',
  'Step 2/7 : FROM ${LOVESEAT_WORKER}',
  ' ---> 3f9c1a7e2b4d',
  'Step 3/7 : USER root',
  ' ---> Using cache',
  ' ---> 8a1d0c5e9f22',
  'Step 4/7 : RUN apt-get update && apt-get install -y --no-install-recommends libicu-dev && rm -rf /var/lib/apt/lists/*',
  ' ---> Using cache',
  ' ---> c47b2e91d0a3',
  `Step 5/7 : RUN ${install}`,
  ' ---> Running in 5e2f8b1c7a90',
  'dotnet-install: Attempting to download using aka.ms link https://dotnetcli.azureedge.net/dotnet/Sdk/11.0.100/dotnet-sdk-11.0.100-linux-x64.tar.gz',
  'curl: (22) The requested URL returned error: 404',
  'dotnet-install: The resource at aka.ms link is not available.',
  'dotnet_install: Error: Could not find `.NET Core SDK` with version = 11.0.100',
  'Refer to: https://aka.ms/dotnet-os-lifecycle for information on .NET Core support',
].join('\n')

/** Failed in Implement: its Project's image didn't build from `.loveseat/Dockerfile`. */
export const acme8 = (kit: Kit, project: Project) =>
  kit.item({
    project,
    number: 8,
    title: 'Run the pricing service tests on every change',
    body: 'The pricing service is .NET; its tests only run on a laptop today.',
    phase: 'implement',
    status: 'failed',
    track: 'small',
    createdAgo: 70,
    updatedAgo: 52,
    phases: [
      triaged(70, 'small', 'One test command to add, and the SDK comes from the Project’s Dockerfile.'),
      ...smallTrackSkips(67),
      {
        phase: 'implement',
        status: 'failed',
        ago: 67,
        endedAgo: 52,
        runs: [
          {
            role: 'Builder',
            status: 'failed',
            minutes: 2,
            error,
            transcript: [
              { kind: 'system', text: "Building the Project's image from .loveseat/Dockerfile…" },
              { kind: 'system', text: buildOutput },
            ],
          },
        ],
      },
    ],
  })
