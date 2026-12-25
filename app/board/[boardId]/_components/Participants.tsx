"use client";

import { useOthers, useSelf } from "@/liveblocks.config";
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
import { getUserColor } from "@/lib/colors";
import {
  participantInitial,
  summarizeParticipants,
  type Participant,
} from "@/lib/participants";
import { usePresenceIdentity } from "./usePresenceIdentity";

export default function Participants() {
  usePresenceIdentity();

  const self = useSelf();
  const others = useOthers();

  const participants: Participant[] = [
    {
      key: "self",
      name: self.info?.name ?? "You",
      avatar: self.info?.avatar || undefined,
      color: getUserColor(self.id),
      isSelf: true,
    },
    ...others.map((other) => ({
      key: String(other.connectionId),
      name: other.info?.name ?? "Anonymous",
      avatar: other.info?.avatar || undefined,
      color: other.presence?.color ?? getUserColor(other.id),
      isSelf: false,
    })),
  ];

  const { shown, overflow } = summarizeParticipants(participants);

  return (
    <div className="absolute top-4 right-4 z-10 flex items-center rounded-lg bg-white px-2 py-1.5 shadow">
      <AvatarGroup>
        {shown.map((user) => (
          <Tooltip key={user.key}>
            <TooltipTrigger asChild>
              <Avatar className="border-2" style={{ borderColor: user.color }}>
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
