PRAGMA foreign_keys=OFF;

CREATE TABLE "_FolderRecipe_backup" AS
SELECT "folderId", "recipeId", "createdAt" FROM "FolderRecipe";

CREATE TABLE "new_Folder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'folder',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

INSERT INTO "new_Folder" ("id", "name", "icon", "createdAt", "updatedAt")
SELECT "id", "name", "icon", "createdAt", "updatedAt"
FROM "Folder"
WHERE "id" IN (
    SELECT MIN("id") FROM "Folder" GROUP BY "name"
);

DROP TABLE "FolderRecipe";
DROP TABLE "Folder";
ALTER TABLE "new_Folder" RENAME TO "Folder";

CREATE UNIQUE INDEX "Folder_name_key" ON "Folder"("name");

CREATE TABLE "FolderRecipe" (
    "folderId" TEXT NOT NULL,
    "recipeId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("folderId", "recipeId"),
    CONSTRAINT "FolderRecipe_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "Folder" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FolderRecipe_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "FolderRecipe" ("folderId", "recipeId", "createdAt")
SELECT b."folderId", b."recipeId", b."createdAt"
FROM "_FolderRecipe_backup" b
INNER JOIN "Folder" f ON f."id" = b."folderId";

DROP TABLE "_FolderRecipe_backup";

PRAGMA foreign_keys=ON;
