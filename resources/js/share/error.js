/** A problem with a shared link, in words fit to show. */
export class ShareError extends Error {
    name = 'ShareError';
}

export const damaged = () => new ShareError('That shared link is damaged or incomplete. Nothing was opened.');
