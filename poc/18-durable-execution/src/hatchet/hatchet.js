import { HatchetClient } from '@hatchet-dev/typescript-sdk/v1';

let h;
// lazy: HATCHET_CLIENT_TOKEN only exists once the driver has created it (client.setup)
export const hatchet = () => (h ??= HatchetClient.init());
