# UI conventions

## Dialog sizes

Every dialog picks one of three sizes with `DialogContent`'s `size` prop (`apps/renderer/src/components/ui/dialog.tsx`) instead of setting its own width. Forum does the same.

| Size   | Width                                            | For                                                   | Used by                                          |
| ------ | ------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------ |
| `sm`   | 448px (the default)                              | A small, focused dialog: a few fields or a short list | Tags, rename tag, delete tag, shortcuts, updates |
| `md`   | 672px                                            | A bigger panel                                        | Settings, chat imports                           |
| `full` | The window less a 2rem margin (1rem when narrow) | Managing lots of things at once                       | Repos                                            |

`sm` and `md` grow with their content up to the window less 4rem, then scroll; `full` always fills its space and scrolls inside. Narrow content inside a `full` dialog (a form, say) keeps its own max width rather than stretching. A dialog may still set its height or layout (Settings has a fixed height and a sidebar), but not its width.

The dialog lays its children out in a single grid column that can shrink below its content (`grid-cols-[minmax(0,1fr)]`), so long text such as a path truncates instead of widening the dialog. A button that shouldn't stretch across it takes `justify-self-start`.

## No ellipsis on actions

Menu items and buttons never end in "…", even when they open a dialog or a picker ("Rename", "Delete", "Browse", not "Rename…"). The dialog is what asks for input or confirmation, so the dots add nothing. A trailing "…" means only that something is in progress ("Cloning…", "Connecting…"), or marks cut-off text.

## Loading states

On the desktop, data comes off disk and loads almost instantly; over remote control it crosses the relay and can take a while. A screen that needs data shows nothing of itself until all of it has arrived, rather than appearing piece by piece (a composer under an empty feed), and its loading state goes inside `DelayedLoading` (`apps/renderer/src/components/DelayedLoading.tsx`), which renders nothing until the load has taken 500ms. So the desktop never shows a loader, not even for a frame, and a slow load soon shows it's working. A session waits for both its transcript and its feed (`SessionView`). Once loaded, a view stays up while its streams reconnect: they keep their last value until the new snapshot replaces it.
