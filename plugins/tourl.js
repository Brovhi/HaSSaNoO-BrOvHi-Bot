async function uploadMedia(buffer, extension) {
    const providers = [
        {
            name: 'Catbox',
            url: 'https://catbox.moe/user/api.php',
            field: 'fileToUpload',
            extra: { reqtype: 'fileupload' }
        },
        {
            name: '0x0.st',
            url: 'https://0x0.st',
            field: 'file'
        }
    ];

    let lastError;

    for (const provider of providers) {
        try {
            const form = new FormData();

            if (provider.extra) {
                for (const [key, value] of Object.entries(provider.extra)) {
                    form.append(key, value);
                }
            }

            form.append(
                provider.field,
                new Blob([buffer]),
                `hassan.${extension}`
            );

            const response = await fetch(provider.url, {
                method: 'POST',
                body: form,
                signal: AbortSignal.timeout(120000)
            });

            const result = (await response.text()).trim();

            if (!response.ok || !result.startsWith('http')) {
                throw new Error(
                    `${provider.name}: HTTP ${response.status} - ${result.slice(0, 150)}`
                );
            }

            return result;

        } catch (error) {
            console.error(`[TOURL] ${provider.name}:`, error.message);
            lastError = error;
        }
    }

    throw lastError || new Error('All upload providers failed.');
}
