"use client";

import { useBoardSync } from "@/lib/sync/context";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  participantInitial,
  summarizeParticipants,
  type Participant,
} from "@/lib/participants";

/**
 * Avatar stack for everyone in the room: the current user first, capped with
 * a "+N" count. Names, colours and avatars come from the sync adapter (the
 * auth endpoint's user info in hosted mode, the guest identity in keyless mode).
 */
export default function Participants() {
  const { self, others } = useBoardSync();

  const participants: Participant[] = [
    ...(self
      ? [{ key: "self", name: self.name, avatar: self.avatar || undefined, color: self.color, isSelf: true }]
      : []),
    ...others.map((other) => ({
      key: other.id,
      name: other.name,
      avatar: other.avatar || undefined,
      color: other.color,
      isSelf: false,
    })),
  ];

  const { shown, overflow } = summarizeParticipants(participants);

  return (
    <div className="absolute top-4 right-4 z-10 flex items-center glass sm px-2 py-1.5" data-testid="participants">
      <AvatarGroup>
        {shown.map((user) => (
          <Tooltip key={user.key}>
            <TooltipTrigger asChild>
              <Avatar className="border-2" style={{ borderColor: user.color }} data-testid="participant">
                <AvatarImage src={user.avatar} alt="" />
                <AvatarFallback
                  className="text-xs font-semibold text-white"
                  style={{ backgroundColor: user.color }}
                >
                  {participantInitial(user.name)}
                </AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {user.isSelf ? `${user.name} (you)` : user.name}
            </TooltipContent>
          </Tooltip>
        ))}
        {overflow > 0 && (
          <AvatarGroupCount className="text-xs font-semibold">+{overflow}</AvatarGroupCount>
        )}
      </AvatarGroup>
    </div>
  );
}
