from stride.server import main
import sys,runpy
if '--studio' in sys.argv:
    runpy.run_module('stride.studio',run_name='__main__')
else:
    main()

