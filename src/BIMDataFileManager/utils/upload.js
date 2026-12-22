/**
 * Upload a file as a new document of the given folder.
 *
 * @param {{
 *   apiUrl: string,
 *   spaceId: number,
 *   projectId: number,
 *   accessToken: string,
 *   folderId: number,
 *   file: File,
 *   onProgress?: (percent: number) => void
 * }} options
 * @returns {Promise<Object>} the created document
 */
export function uploadDocument({
  apiUrl,
  spaceId,
  projectId,
  accessToken,
  folderId,
  file,
  onProgress,
}) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("name", file.name);
    formData.append("parent_id", folderId);

    const request = new XMLHttpRequest();
    request.open(
      "POST",
      `${apiUrl}/cloud/${spaceId}/project/${projectId}/document`
    );
    request.setRequestHeader("authorization", `Bearer ${accessToken}`);

    request.upload.addEventListener("progress", e => {
      if (e.lengthComputable && onProgress) {
        onProgress((e.loaded / e.total) * 100);
      }
    });

    request.addEventListener("load", () => {
      if (request.status === 201) {
        try {
          const document = JSON.parse(request.response);
          document.created_at = new Date(document.created_at);
          document.updated_at = new Date(document.updated_at);
          resolve(document);
        } catch (error) {
          reject(error);
        }
      } else {
        reject(
          new Error(
            `${file.name}: ${request.statusText || `upload failed (${request.status})`}`
          )
        );
      }
    });
    request.addEventListener("error", () =>
      reject(new Error(`${file.name}: network error`))
    );
    request.addEventListener("abort", () =>
      reject(new Error(`${file.name}: upload aborted`))
    );

    request.send(formData);
  });
}
