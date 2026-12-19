// Delivery wiring that showPonyFeature requires (guest mail and host
// notifications go through ctx.notify). Guests are addressed by typed email.

import {
  createChannelEmailFeature,
  type EmailTransport,
} from "@cosmicdrift/kumiko-bundled-features/channel-email";
import { createChannelInAppFeature } from "@cosmicdrift/kumiko-bundled-features/channel-in-app";
import {
  createDeliveryFeature,
  type NotificationLinkFor,
  type NotificationSubjectFor,
} from "@cosmicdrift/kumiko-bundled-features/delivery";
import { composeRendererStack } from "@cosmicdrift/kumiko-dev-server/compose-stacks";
import type { FeatureDefinition } from "@cosmicdrift/kumiko-framework/engine";
import { resolveStoredUserEmail } from "@cosmicdrift/kumiko-server-runtime";

export function deliveryFeatures(
  transport: EmailTransport,
  targets: {
    readonly notificationLinkFor?: NotificationLinkFor;
    readonly notificationSubjectFor?: NotificationSubjectFor;
  } = {},
): FeatureDefinition[] {
  return [
    ...composeRendererStack(),
    createDeliveryFeature({ adminArea: "tenant", ...targets }),
    createChannelInAppFeature({ acrossMemberships: true }),
    createChannelEmailFeature({ transport, resolveEmail: resolveStoredUserEmail }),
  ];
}
