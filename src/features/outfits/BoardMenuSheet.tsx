/**
 * What can be done to the open board: rename it, or delete it.
 *
 * Deleting says up front what happens to the outfits in it — they stay, with
 * no board — because "delete board" otherwise reads as "delete everything in
 * it", and that fear is what stops people tidying up. The delete itself is
 * undone from the toast rather than confirmed here, so the common case costs
 * one tap and a mistake costs one more.
 */

import { useTranslation } from 'react-i18next';

import { ListGroup, ListRow, Sheet } from '@/components/ui';
import type { Board } from '@/db/types';

export type BoardMenuSheetProps = {
  board: Board | null;
  onShare: () => void;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
};

export function BoardMenuSheet({
  board,
  onShare,
  onRename,
  onDelete,
  onClose,
}: BoardMenuSheetProps) {
  const { t } = useTranslation();

  return (
    <Sheet visible={board !== null} onClose={onClose} title={board?.name ?? ''}>
      <ListGroup>
        <ListRow
          title={t('outfits.shareBoard')}
          subtitle={
            board && board.sharedWith.length > 0
              ? t('outfits.sharedWithCount', { count: board.sharedWith.length })
              : undefined
          }
          onPress={onShare}
        />
        <ListRow title={t('outfits.renameBoard')} onPress={onRename} />
        <ListRow
          title={t('outfits.deleteBoard')}
          subtitle={
            board && board.outfitCount > 0
              ? t('outfits.deleteBoardKeeps', { count: board.outfitCount })
              : undefined
          }
          destructive
          onPress={onDelete}
        />
      </ListGroup>
    </Sheet>
  );
}
