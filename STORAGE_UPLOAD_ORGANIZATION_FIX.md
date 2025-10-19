# Fix: Storage Upload Organization ID

## Problem

The storage upload functionality was not receiving or passing the `organizationId` parameter, which meant files couldn't be properly associated with organizations for storage tracking and billing purposes.

### Issues Identified

1. **Backend Controller**: `UploadFileController` wasn't receiving `organizationId` as a parameter
2. **Frontend Hook**: `useUploadFileMutation` wasn't accepting or passing `organizationId`
3. **Components**: Components using the upload hook weren't providing `organizationId`

## Solution

Updated the entire upload flow to include and pass the `organizationId` parameter from frontend to backend.

### Changes Made

#### 1. Backend Controller

**File**: `apps/api/src/modules/storage/controllers/upload-file.controller.ts`

**Before**:

```typescript
@Post('upload')
async handle(
  @UploadedFile() file: Express.Multer.File,
  @Query('folder') folder: string = 'uploads',
  @Request() req: any,
) {
  return this.uploadFileUseCase.execute({
    file,
    folder,
    userId: req.user.id,
  });
}
```

**After**:

```typescript
@Post(':orgId/upload')
@ApiParam({
  name: 'orgId',
  description: 'ID da organização',
  type: 'string',
})
async handle(
  @UploadedFile() file: Express.Multer.File,
  @Param('orgId') organizationId: string,
  @Query('folder') folder: string = 'uploads',
  @Request() req: any,
) {
  return this.uploadFileUseCase.execute({
    file,
    folder,
    userId: req.user.id,
    organizationId,
  });
}
```

**Key Changes**:

- Changed route from `/storage/upload` to `/storage/:orgId/upload`
- Added `@Param('orgId')` to extract organization ID from path
- Pass `organizationId` to use case
- Updated Swagger documentation

#### 2. Frontend Hook

**File**: `apps/web/src/hooks/api/storage/use-upload-file.mutation.tsx`

**Before**:

```typescript
interface UseUploadFileMutationProps {
  folder?: string;
}

export const useUploadFileMutation = ({
  folder = "documents",
}: UseUploadFileMutationProps = {}) => {
  const axios = useAxios();

  return useMutation({
    mutationFn: async (file: File) => {
      // ...
      const response = await axios.post(
        `/storage/upload?folder=${folder}`,
        formData
      );
      // ...
    },
  });
};
```

**After**:

```typescript
interface UseUploadFileMutationProps {
  organizationId: string;
  folder?: string;
}

export const useUploadFileMutation = ({
  organizationId,
  folder = "documents",
}: UseUploadFileMutationProps) => {
  const axios = useAxios();

  return useMutation({
    mutationFn: async (file: File) => {
      // ...
      const response = await axios.post(
        `/storage/${organizationId}/upload?folder=${folder}`,
        formData
      );
      // ...
    },
  });
};
```

**Key Changes**:

- Added `organizationId` as required parameter
- Updated API endpoint to include `organizationId` in path
- Removed default empty object (organizationId is now required)

#### 3. Component Updates

**Files**:

- `apps/web/src/components/documents/UploadVersionDialog.tsx`
- `apps/web/src/components/documents/CreateDocumentDialog.tsx`

**Before**:

```typescript
const uploadMutation = useUploadFileMutation();
```

**After**:

```typescript
const uploadMutation = useUploadFileMutation({
  organizationId,
  folder: "documents",
});
```

**Key Changes**:

- Pass `organizationId` (already available as component prop)
- Explicitly specify `folder` parameter

## Impact

### ✅ Positive Impacts

1. **Storage Tracking**: Files are now properly associated with organizations
2. **Billing Accuracy**: Storage usage can be calculated per organization
3. **Data Integrity**: Clear ownership of files in the database
4. **API Consistency**: Follows REST pattern used elsewhere (`/resource/:orgId/action`)

### ⚠️ Breaking Changes

**API Endpoint Change**:

- Old: `POST /storage/upload?folder=documents`
- New: `POST /storage/:orgId/upload?folder=documents`

**Migration Required**:

- All code using the old upload endpoint must be updated
- Frontend components automatically updated in this fix

## Testing Checklist

After deploying this change:

- [ ] Upload file from document creation dialog
- [ ] Upload new document version
- [ ] Verify `organization_id` is set in `storage_files` table
- [ ] Verify storage calculation includes uploaded files
- [ ] Check Swagger documentation at `/api/docs`
- [ ] Test upload with different organizations
- [ ] Verify file permissions still work correctly

## Database Verification

After upload, verify in database:

```sql
-- Check if organization_id is being set
SELECT id, key, organization_id, size, created_at
FROM storage_files
WHERE organization_id IS NOT NULL
ORDER BY created_at DESC
LIMIT 10;

-- Verify storage calculation
SELECT
  o.id,
  o.name,
  o.storage_bytes,
  COUNT(sf.id) as file_count,
  SUM(sf.size) as calculated_bytes
FROM organizations o
LEFT JOIN storage_files sf ON sf.organization_id = o.id
GROUP BY o.id, o.name, o.storage_bytes;
```

## Related Files

### Backend

- `apps/api/src/modules/storage/controllers/upload-file.controller.ts` - Controller
- `apps/api/src/modules/storage/useCases/uploadFile.useCase.ts` - Use case
- `apps/api/src/modules/storage/useCases/saveFileRecord.useCase.ts` - Save record

### Frontend

- `apps/web/src/hooks/api/storage/use-upload-file.mutation.tsx` - Hook
- `apps/web/src/components/documents/UploadVersionDialog.tsx` - Component
- `apps/web/src/components/documents/CreateDocumentDialog.tsx` - Component

### Database

- `apps/api/db/migrations/20251020000002-add-organization-to-storage-files.js` - Migration

## Next Steps

1. **Deploy to Staging**: Test upload flow with real data
2. **Monitor Logs**: Check for any upload failures
3. **Verify Storage Calculation**: Run storage calculation for test organizations
4. **Update Documentation**: Update any API documentation or integration guides
5. **Communicate Changes**: Notify team of API endpoint change

## Summary

This fix ensures that all uploaded files are properly associated with their organizations, enabling accurate storage tracking and billing. The change follows REST conventions and maintains consistency with the rest of the API.
