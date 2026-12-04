import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const region = process.env.REGION ?? '';

// WHEN_REQUIRED: sem isso o SDK (>= 3.729) assina a URL pré-assinada com o
// CRC32 de um corpo vazio (x-amz-checksum-crc32=AAAAAA==) e o S3 rejeita o
// upload real do navegador por divergência de checksum.
export const s3Client = new S3Client({
  region,
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED'
});

export const getPresignedUploadUrl = async (
  key: string,
  bucketName: string
): Promise<{ photoUrl: string; uploadUrl: string }> => {
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    ContentType: 'image/jpeg'
  });

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
  const photoUrl = `https://${bucketName}.s3.amazonaws.com/${key}`;

  return { photoUrl, uploadUrl };
};
