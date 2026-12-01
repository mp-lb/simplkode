# UI conventions

## Dialog sizes

Every dialog picks one of three sizes with `DialogContent`'s `size` prop (`apps/renderer/src/components/ui/dialog.tsx`) instead of setting its own width. Forum does the same.

| Size   | Width                                            | For                                                   | Used by                              |
| ------ | ------------------------------------------------ | ----------------------------------------------------- | ------------------------------------ |
| `sm`   | 448px (the default)                              | A small, focused dialog: a few fields or a short list | Tags, rename tag, shortcuts, updates |
| `md`   | 672px                                            | A bigger panel                                        | Settings, T3 Code import             |
| `full` | The window less a 2rem margin (1rem when narrow) | Managing lots of things at once                       | Repos                                |

`sm` and `md` grow with their content up to the window less 4rem, then scroll; `full` always fills its space and scrolls inside. Narrow content inside a `full` dialog (a form, say) keeps its own max width rather than stretching. A dialog may still set its height or layout (Settings has a fixed height and a sidebar), but not its width.
