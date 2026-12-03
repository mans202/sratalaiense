CREATE TABLE "ActivityNotification" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "clubId" TEXT,
  "eventKey" VARCHAR(220) NOT NULL,
  "type" VARCHAR(40) NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "body" VARCHAR(500) NOT NULL,
  "href" VARCHAR(300) NOT NULL,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ActivityNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ActivityNotification_userId_eventKey_key"
  ON "ActivityNotification"("userId", "eventKey");
CREATE INDEX "ActivityNotification_userId_readAt_createdAt_idx"
  ON "ActivityNotification"("userId", "readAt", "createdAt");
CREATE INDEX "ActivityNotification_clubId_createdAt_idx"
  ON "ActivityNotification"("clubId", "createdAt");

ALTER TABLE "ActivityNotification"
  ADD CONSTRAINT "ActivityNotification_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
