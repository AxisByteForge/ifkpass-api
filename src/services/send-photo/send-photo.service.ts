import { getPresignedUploadUrl } from '@/infra/storage/s3.service';
import {
  SendPhotoServiceRequest,
  SendPhotoUseCaseResponse
} from './send-photo.service.interface';
import { right } from '@/shared/types/either';

export const sendPhoto = async (
  input: SendPhotoServiceRequest
): Promise<SendPhotoUseCaseResponse> => {
  const bucketName = process.env.PROFILE_BUCKET_NAME as string;
  // Nome único por envio: a URL muda quando a foto muda — o navegador não
  // mostra a antiga do cache e a troca de foto é detectada como alteração
  // de dado impresso (volta para análise).
  const key = `users/${input.Id}/profile-photo-${Date.now()}.jpg`;

  const { photoUrl, uploadUrl } = await getPresignedUploadUrl(key, bucketName);

  return right({
    photoUrl,
    uploadUrl
  });
};
