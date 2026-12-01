// Match named_profile_is_live without importing or starting the remote runtime.
// Log rotation can leave directories under profiles/ that are not profiles.
export const REMOTE_PROFILE_INVENTORY_PY = `
import pathlib, sys
root = pathlib.Path(sys.argv[1])
markers = ('config.yaml', '.env', 'SOUL.md', 'profile.yaml', 'auth.json', 'state.db')
if root.is_dir():
    for home in sorted(root.iterdir()):
        if not home.is_dir() or (root / '.deleted' / home.name).exists():
            continue
        if any((home / marker).is_file() or (home / marker).is_symlink() for marker in markers):
            print(home.name)
`
