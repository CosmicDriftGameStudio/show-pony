// Delivery wiring that showPonyFeature requires (guest mail and host
// notifications go through ctx.notify). Guests are addressed by typed email.

import {
  createChannelEmailFeature,
  type EmailTransport,
} from "@cosmicdrift/kumiko-bundled-features/channel-email";
import { createChannelInAppFeature } from "@cosmicdrift/kumiko-bundled-features/channel-in-app";
import { createDeliveryFeature } from "@cosmicdrift/kumiko-bundled-features/delivery";
import { composeRendererStack } from "@cosmicdrift/kumiko-dev-server/compose-stacks";
import type { FeatureDefinition } from "@cosmicdrift/kumiko-framework/engine";
import { resolveStoredUserEmail } from "@cosmicdrift/kumiko-server-runtime";

export function deliveryFeatures(transport: EmailTransport): FeatureDefinition[] {
  return [
    ...composeRendererStack(),
    createDeliveryFeature({ adminArea: "tenant" }),
    createChannelInAppFeature({ acrossMemberships: true }),
    createChannelEmailFeature({ transport, resolveEmail: resolveStoredUserEmail }),
  ];
}
