-- CreateTable
CREATE TABLE "public"."Language" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" JSONB,
    "iso639v1" VARCHAR(2),
    "iso639v2T" VARCHAR(3) NOT NULL,
    "iso639v2B" VARCHAR(3) NOT NULL,
    "iso639v3" VARCHAR(3) NOT NULL,
    "isRTL" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Language_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CountryBlacklist" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "listKey" TEXT NOT NULL,
    "countryId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "CountryBlacklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Country" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" JSONB,
    "alternativeName" JSONB,
    "alpha2Code" VARCHAR(2) NOT NULL,
    "alpha3Code" VARCHAR(3) NOT NULL,
    "numberCode" VARCHAR(3) NOT NULL,
    "phonePrefix" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Country_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CountryBanks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "countryId" UUID NOT NULL,
    "bankId" UUID NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "CountryBanks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CountryBankCurrencies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "countryBanksId" UUID,
    "currencyId" UUID NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "CountryBankCurrencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Bank" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "bankCode" VARCHAR(4) NOT NULL,
    "name" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Bank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AdministrativeAreaLanguages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "areaId" UUID NOT NULL,
    "languageId" UUID NOT NULL,
    "officialLanguage" BOOLEAN DEFAULT false,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "AdministrativeAreaLanguages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Currency" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" JSONB,
    "alpha3Code" VARCHAR(3) NOT NULL,
    "numberCode" VARCHAR(3) NOT NULL,
    "symbol" VARCHAR(5),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Currency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CountryCurrencies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "countryId" UUID NOT NULL,
    "currencyId" UUID NOT NULL,
    "isPrimary" BOOLEAN NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "CountryCurrencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AdministrativeDivisions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" JSONB,
    "fromDate" DATE,
    "throughDate" DATE,
    "countryId" UUID,
    "areaId" UUID,
    "childDivisionTypeId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "AdministrativeDivisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Area" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "administrativeDivisionId" UUID NOT NULL,
    "name" JSONB,
    "alternativeName" JSONB,
    "additionalData" JSONB,
    "hasc" TEXT,
    "boundingBox" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Area_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AdministrativeDivisionType" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "typeKey" VARCHAR(30) NOT NULL,
    "name" JSONB,
    "nameOfSum" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "AdministrativeDivisionType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserResidenceAreas" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "administrativeDivisionId" UUID NOT NULL,
    "areaId" UUID NOT NULL,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserResidenceAreas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."CountryLanguages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "countryId" UUID NOT NULL,
    "languageId" UUID NOT NULL,
    "officialLanguage" BOOLEAN DEFAULT false,
    "throughDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "CountryLanguages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Language_iso639v1_key" ON "public"."Language"("iso639v1");

-- CreateIndex
CREATE UNIQUE INDEX "Language_iso639v2T_key" ON "public"."Language"("iso639v2T");

-- CreateIndex
CREATE UNIQUE INDEX "Language_iso639v2B_key" ON "public"."Language"("iso639v2B");

-- CreateIndex
CREATE UNIQUE INDEX "Language_iso639v3_key" ON "public"."Language"("iso639v3");

-- CreateIndex
CREATE UNIQUE INDEX "Country_alpha2Code_key" ON "public"."Country"("alpha2Code");

-- CreateIndex
CREATE UNIQUE INDEX "Country_alpha3Code_key" ON "public"."Country"("alpha3Code");

-- CreateIndex
CREATE UNIQUE INDEX "Country_numberCode_key" ON "public"."Country"("numberCode");

-- CreateIndex
CREATE UNIQUE INDEX "Currency_alpha3Code_key" ON "public"."Currency"("alpha3Code");

-- CreateIndex
CREATE UNIQUE INDEX "Currency_numberCode_key" ON "public"."Currency"("numberCode");

-- CreateIndex
CREATE UNIQUE INDEX "AdministrativeDivisionType_typeKey_key" ON "public"."AdministrativeDivisionType"("typeKey");

-- AddForeignKey
ALTER TABLE "public"."CountryBlacklist" ADD CONSTRAINT "CountryBlacklist_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "public"."Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryBanks" ADD CONSTRAINT "CountryBanks_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "public"."Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryBanks" ADD CONSTRAINT "CountryBanks_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "public"."Bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryBankCurrencies" ADD CONSTRAINT "CountryBankCurrencies_countryBanksId_fkey" FOREIGN KEY ("countryBanksId") REFERENCES "public"."CountryBanks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryBankCurrencies" ADD CONSTRAINT "CountryBankCurrencies_currencyId_fkey" FOREIGN KEY ("currencyId") REFERENCES "public"."Currency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AdministrativeAreaLanguages" ADD CONSTRAINT "AdministrativeAreaLanguages_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "public"."Area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AdministrativeAreaLanguages" ADD CONSTRAINT "AdministrativeAreaLanguages_languageId_fkey" FOREIGN KEY ("languageId") REFERENCES "public"."Language"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryCurrencies" ADD CONSTRAINT "CountryCurrencies_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "public"."Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryCurrencies" ADD CONSTRAINT "CountryCurrencies_currencyId_fkey" FOREIGN KEY ("currencyId") REFERENCES "public"."Currency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AdministrativeDivisions" ADD CONSTRAINT "AdministrativeDivisions_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "public"."Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AdministrativeDivisions" ADD CONSTRAINT "AdministrativeDivisions_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "public"."Area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AdministrativeDivisions" ADD CONSTRAINT "AdministrativeDivisions_childDivisionTypeId_fkey" FOREIGN KEY ("childDivisionTypeId") REFERENCES "public"."AdministrativeDivisionType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Area" ADD CONSTRAINT "Area_administrativeDivisionId_fkey" FOREIGN KEY ("administrativeDivisionId") REFERENCES "public"."AdministrativeDivisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserResidenceAreas" ADD CONSTRAINT "UserResidenceAreas_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserResidenceAreas" ADD CONSTRAINT "UserResidenceAreas_administrativeDivisionId_fkey" FOREIGN KEY ("administrativeDivisionId") REFERENCES "public"."AdministrativeDivisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserResidenceAreas" ADD CONSTRAINT "UserResidenceAreas_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "public"."Area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryLanguages" ADD CONSTRAINT "CountryLanguages_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "public"."Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."CountryLanguages" ADD CONSTRAINT "CountryLanguages_languageId_fkey" FOREIGN KEY ("languageId") REFERENCES "public"."Language"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
