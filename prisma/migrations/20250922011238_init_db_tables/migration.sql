-- CreateEnum
CREATE TYPE "public"."EmailOutgoingAttemptsStatusType" AS ENUM ('SENT', 'IN_PROGRESS', 'FAILED');

-- CreateEnum
CREATE TYPE "public"."EmailTransporterType" AS ENUM ('SMTP');

-- CreateEnum
CREATE TYPE "public"."MediaType" AS ENUM ('IMAGE', 'DOCUMENT', 'VIDEO', 'TEXT', 'AUDIO', 'COMPRESSED', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."WalletStatus" AS ENUM ('CLOSED', 'INACTIVE');

-- CreateTable
CREATE TABLE "public"."Server" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT,
    "endpoint" TEXT NOT NULL,
    "absolutePath" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Server_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."MediaUploadProcess" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "processKey" TEXT NOT NULL,
    "requiresAuth" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "MediaUploadProcess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."MediaUploadProcessRule" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "minFileSize" INTEGER,
    "maxFileSize" INTEGER,
    "allowedExtensions" TEXT[],
    "allowedMimeTypes" TEXT[],
    "minWidth" INTEGER,
    "minHeight" INTEGER,
    "maxWidth" INTEGER,
    "maxHeight" INTEGER,
    "minVideoLength" INTEGER,
    "maxVideoLength" INTEGER,
    "throughDate" TIMESTAMP(3),
    "MediaUploadProcessId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaUploadProcessRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Media" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "url" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "fileExtension" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "type" "public"."MediaType" NOT NULL,
    "size" BIGINT NOT NULL,
    "details" JSONB,
    "tags" TEXT[],
    "order" INTEGER NOT NULL DEFAULT 0,
    "serverId" UUID,
    "parent_id" UUID,
    "uploadedByUserId" UUID,
    "mediaUploadProcessRuleId" UUID NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EmailSMTPConfiguration" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "emailProviderId" UUID NOT NULL,
    "host" TEXT NOT NULL,
    "port" INTEGER NOT NULL,
    "secure" BOOLEAN NOT NULL,
    "user" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "EmailSMTPConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EmailMailgunConfiguration" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "emailProviderId" UUID NOT NULL,
    "apiKey" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "EmailMailgunConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EmailList" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EmailOutgoingLog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "locale" VARCHAR(3) NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "emailListId" UUID NOT NULL,
    "textBody" TEXT NOT NULL,
    "htmlBodyMediaId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailOutgoingLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EmailOutgoingAttempt" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "status" "public"."EmailOutgoingAttemptsStatusType" NOT NULL,
    "emailProviderId" UUID NOT NULL,
    "emailOutgoingLogId" UUID NOT NULL,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "EmailOutgoingAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."User" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profileId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserProfile" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firstName" JSONB,
    "secondName" JSONB,
    "thirdName" JSONB,
    "lastName" JSONB,
    "birthdate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserSetting" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "UserSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserPasswords" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "password" VARCHAR(80) NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserPasswords_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EmailSenderProvider" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "transporter" "public"."EmailTransporterType" NOT NULL,
    "sMTPConfigurationId" UUID,
    "mailgunSMTPConfigurationId" UUID,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "EmailSenderProvider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserEmails" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "email" VARCHAR(64) NOT NULL,
    "verifiedDate" TIMESTAMP(3),
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserEmails_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserMobiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "mobileNumber" VARCHAR(15) NOT NULL,
    "verifiedDate" TIMESTAMP(3),
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserMobiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserWhatsApps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "mobileNumber" VARCHAR(15) NOT NULL,
    "verifiedDate" TIMESTAMP(3),
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserWhatsApps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserSessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "expiryDate" TIMESTAMP(3) NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserSessionsActivities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sessionId" UUID NOT NULL,
    "ipAddress" VARCHAR(45) NOT NULL,
    "userAgent" TEXT NOT NULL,
    "expiryDate" TIMESTAMP(3) NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSessionsActivities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Role" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "roleKey" TEXT NOT NULL,
    "name" JSONB,
    "hasAllPermissions" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Permission" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "permissionKey" TEXT NOT NULL,
    "name" JSONB,
    "forAllRoles" BOOLEAN DEFAULT false,
    "justForAdmin" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserRole" (
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "throughDate" TIMESTAMP(3),

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "public"."UserPermissions" (
    "userId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "throughDate" TIMESTAMP(3),

    CONSTRAINT "UserPermissions_pkey" PRIMARY KEY ("userId","permissionId")
);

-- CreateTable
CREATE TABLE "public"."RolePermission" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "public"."UserPermissionBlacklist" (
    "userId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "blacklistedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "blacklistedByUserId" UUID NOT NULL,

    CONSTRAINT "UserPermissionBlacklist_pkey" PRIMARY KEY ("userId","permissionId")
);

-- CreateTable
CREATE TABLE "public"."UserVerify" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "verifyByUserId" UUID NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "UserVerify_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserRejected" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "rejectedByUserId" UUID NOT NULL,
    "rejectedDate" TIMESTAMP(3),
    "throughDate" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "UserRejected_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserDataRejected" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "rejectedByUserId" UUID NOT NULL,
    "sendNotify" BOOLEAN DEFAULT false,
    "notes" TEXT,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "UserDataRejected_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserDataFieldRejected" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userDataRejectedId" UUID NOT NULL,
    "fieldRejected" TEXT NOT NULL,
    "valueRejected" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "UserDataFieldRejected_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserResetPasswordRequest" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "resetCode" VARCHAR(10) NOT NULL,
    "expirationDate" TIMESTAMP(3) NOT NULL,
    "throughDate" TIMESTAMP(3),
    "queriesCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "UserResetPasswordRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."_Email_Outgoing_Log_Media_Attachments" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_Email_Outgoing_Log_Media_Attachments_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "MediaUploadProcess_processKey_key" ON "public"."MediaUploadProcess"("processKey");

-- CreateIndex
CREATE UNIQUE INDEX "EmailSMTPConfiguration_emailProviderId_key" ON "public"."EmailSMTPConfiguration"("emailProviderId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailMailgunConfiguration_emailProviderId_key" ON "public"."EmailMailgunConfiguration"("emailProviderId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailList_email_key" ON "public"."EmailList"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_profileId_key" ON "public"."User"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailSenderProvider_sMTPConfigurationId_key" ON "public"."EmailSenderProvider"("sMTPConfigurationId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailSenderProvider_mailgunSMTPConfigurationId_key" ON "public"."EmailSenderProvider"("mailgunSMTPConfigurationId");

-- CreateIndex
CREATE UNIQUE INDEX "UserSessions_refreshToken_key" ON "public"."UserSessions"("refreshToken");

-- CreateIndex
CREATE UNIQUE INDEX "Role_roleKey_key" ON "public"."Role"("roleKey");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_permissionKey_key" ON "public"."Permission"("permissionKey");

-- CreateIndex
CREATE INDEX "_Email_Outgoing_Log_Media_Attachments_B_index" ON "public"."_Email_Outgoing_Log_Media_Attachments"("B");

-- AddForeignKey
ALTER TABLE "public"."MediaUploadProcessRule" ADD CONSTRAINT "MediaUploadProcessRule_MediaUploadProcessId_fkey" FOREIGN KEY ("MediaUploadProcessId") REFERENCES "public"."MediaUploadProcess"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Media" ADD CONSTRAINT "Media_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "public"."Server"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Media" ADD CONSTRAINT "Media_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Media" ADD CONSTRAINT "Media_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Media" ADD CONSTRAINT "Media_mediaUploadProcessRuleId_fkey" FOREIGN KEY ("mediaUploadProcessRuleId") REFERENCES "public"."MediaUploadProcessRule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EmailSMTPConfiguration" ADD CONSTRAINT "EmailSMTPConfiguration_emailProviderId_fkey" FOREIGN KEY ("emailProviderId") REFERENCES "public"."EmailSenderProvider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EmailMailgunConfiguration" ADD CONSTRAINT "EmailMailgunConfiguration_emailProviderId_fkey" FOREIGN KEY ("emailProviderId") REFERENCES "public"."EmailSenderProvider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EmailOutgoingLog" ADD CONSTRAINT "EmailOutgoingLog_emailListId_fkey" FOREIGN KEY ("emailListId") REFERENCES "public"."EmailList"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EmailOutgoingLog" ADD CONSTRAINT "EmailOutgoingLog_htmlBodyMediaId_fkey" FOREIGN KEY ("htmlBodyMediaId") REFERENCES "public"."Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EmailOutgoingAttempt" ADD CONSTRAINT "EmailOutgoingAttempt_emailProviderId_fkey" FOREIGN KEY ("emailProviderId") REFERENCES "public"."EmailSenderProvider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EmailOutgoingAttempt" ADD CONSTRAINT "EmailOutgoingAttempt_emailOutgoingLogId_fkey" FOREIGN KEY ("emailOutgoingLogId") REFERENCES "public"."EmailOutgoingLog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."User" ADD CONSTRAINT "User_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "public"."UserProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserSetting" ADD CONSTRAINT "UserSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserPasswords" ADD CONSTRAINT "UserPasswords_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserEmails" ADD CONSTRAINT "UserEmails_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserMobiles" ADD CONSTRAINT "UserMobiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserWhatsApps" ADD CONSTRAINT "UserWhatsApps_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserSessions" ADD CONSTRAINT "UserSessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserSessionsActivities" ADD CONSTRAINT "UserSessionsActivities_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."UserSessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "public"."Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserPermissions" ADD CONSTRAINT "UserPermissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserPermissions" ADD CONSTRAINT "UserPermissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "public"."Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "public"."Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "public"."Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserPermissionBlacklist" ADD CONSTRAINT "UserPermissionBlacklist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserPermissionBlacklist" ADD CONSTRAINT "UserPermissionBlacklist_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "public"."Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserPermissionBlacklist" ADD CONSTRAINT "UserPermissionBlacklist_blacklistedByUserId_fkey" FOREIGN KEY ("blacklistedByUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserVerify" ADD CONSTRAINT "UserVerify_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserVerify" ADD CONSTRAINT "UserVerify_verifyByUserId_fkey" FOREIGN KEY ("verifyByUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserRejected" ADD CONSTRAINT "UserRejected_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserRejected" ADD CONSTRAINT "UserRejected_rejectedByUserId_fkey" FOREIGN KEY ("rejectedByUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserDataRejected" ADD CONSTRAINT "UserDataRejected_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserDataRejected" ADD CONSTRAINT "UserDataRejected_rejectedByUserId_fkey" FOREIGN KEY ("rejectedByUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserDataFieldRejected" ADD CONSTRAINT "UserDataFieldRejected_userDataRejectedId_fkey" FOREIGN KEY ("userDataRejectedId") REFERENCES "public"."UserDataRejected"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserResetPasswordRequest" ADD CONSTRAINT "UserResetPasswordRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."_Email_Outgoing_Log_Media_Attachments" ADD CONSTRAINT "_Email_Outgoing_Log_Media_Attachments_A_fkey" FOREIGN KEY ("A") REFERENCES "public"."EmailOutgoingLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."_Email_Outgoing_Log_Media_Attachments" ADD CONSTRAINT "_Email_Outgoing_Log_Media_Attachments_B_fkey" FOREIGN KEY ("B") REFERENCES "public"."Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;
